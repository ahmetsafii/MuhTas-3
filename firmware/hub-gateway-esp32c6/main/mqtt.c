#include <stdio.h>
#include <stdint.h>
#include <stddef.h>
#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_wifi.h"
#include "esp_system.h"
#include "nvs_flash.h"
#include "esp_event.h"
#include "esp_netif.h"
#include "esp_log.h"
#include "mqtt_client.h"
#include "esp_random.h" 
#include "cJSON.h" 
#include "esp_adc/adc_oneshot.h"
#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_cali_scheme.h"

#include <time.h>       
#include <sys/time.h>  

#include "mqtt.h"
#include "ble.h"
#include "app_utils.h"

#define BATT_ADC_CHANNEL ADC_CHANNEL_6   // GPIO 6 maps to ADC1 Channel 6
#define BATT_ADC_ATTEN   ADC_ATTEN_DB_12 // 12dB attenuation for ~3.1V-3.3V range

static adc_oneshot_unit_handle_t adc1_handle = NULL;
static adc_cali_handle_t adc_cali_handle = NULL;
static bool adc_initialized = false;

// TODO: CHANGE THIS TO YOUR LOCAL COMPUTER'S IP
#define MQTT_BROKER_URI "mqtt://ahmetsafi.com:1883"

static const char *TAG = "MQTT_APP";
static esp_mqtt_client_handle_t client = NULL; // Initially NULL

// --- Simulation State Variables ---
// We keep these static so they remember their value between function calls
static int s_co2_level = 400;  // Base CO2 (ppm)
static int s_aqi_level = 25;   // Base AQI

/**
 * @brief Logic to smoothly simulate changing air quality.
 * instead of random jumps, we "walk" the value up or down slightly.
 */
static void update_simulated_values(void)
{
    // 1. Simulate CO2 (Fluctuate by -10 to +10 ppm)
    // esp_random() returns uint32, we modulo to get small range
    int change = (esp_random() % 21) - 10; 
    s_co2_level += change;

    // Clamp CO2 limits (Fresh air ~400, Stuffy ~2000)
    if (s_co2_level < 400) s_co2_level = 400;
    if (s_co2_level > 2000) s_co2_level = 2000;

    // 2. Simulate AQI (Fluctuate by -2 to +2)
    change = (esp_random() % 5) - 2;
    s_aqi_level += change;

    // Clamp AQI limits (0 is good, 500 is hazardous)
    if (s_aqi_level < 0) s_aqi_level = 0;
    if (s_aqi_level > 500) s_aqi_level = 500;
}

// State Variables
static char s_mqtt_topic_telemetry[128]; 
static char s_mqtt_topic_command[128];   // Listen here
static char s_mqtt_topic_response[128];  // Reply here
static char s_mqtt_topic_status[128];
static char gateway_serial[13];


// --- Helper: Parse MAC String "AA:BB..." to Bytes ---
static void parse_mac_string(const char *str, uint8_t *mac_out) {
    unsigned int bytes[6];
    if (sscanf(str, "%x:%x:%x:%x:%x:%x", 
        &bytes[0], &bytes[1], &bytes[2], &bytes[3], &bytes[4], &bytes[5]) == 6) {
        for (int i = 0; i < 6; i++) mac_out[i] = (uint8_t)bytes[i];
    } else {
        // Handle format without colons if needed, or error
        memset(mac_out, 0, 6);
    }
}

// --- Helper: Send Response back to Server ---
void mqtt_send_command_response(const char* method, const char* status, const char* message)
{
    if (client == NULL) return;
    
    char payload[256];
    // Payload: {"method": "pair", "status": "success", "msg": "Initiated"}
    snprintf(payload, sizeof(payload), 
             "{\"method\": \"%s\", \"status\": \"%s\", \"msg\": \"%s\"}", 
             method, status, message);

    esp_mqtt_client_publish(client, s_mqtt_topic_response, payload, 0, 0, 0);
    ESP_LOGI(TAG, "Sent Response: %s", payload);
}

// --- Deferred Factory Reset / Erase Flash ---
// Runs in its own task so the QoS-1 response can flush over the wire BEFORE
// we tear down the radio and wipe NVS. Triggered by the server's
// "factory_reset" command, which is sent when this device is deleted from
// the system. After the wipe we reboot, so the device comes back up
// unprovisioned and re-enters BLE pairing mode.
static void factory_reset_task(void *pvParameters)
{
    ESP_LOGW(TAG, "🧹 Factory reset scheduled. Flushing response, then wiping flash...");

    // 1. Give the ack + any pending publishes time to leave the device.
    vTaskDelay(pdMS_TO_TICKS(1500));

    // 2. Announce we're going offline cleanly (best-effort).
    mqtt_send_device_status(NULL, "offline");
    vTaskDelay(pdMS_TO_TICKS(500));

    // 3. Stop the MQTT client so it isn't reconnecting mid-erase.
    if (client != NULL) {
        esp_mqtt_client_stop(client);
    }

    // 4. Wipe NVS (WiFi creds, ownership, secret key — everything).
    app_utils_full_factory_erase();

    // 5. Reboot into a clean, unprovisioned (BLE pairing) state.
    ESP_LOGW(TAG, "🔄 Rebooting into factory state...");
    vTaskDelay(pdMS_TO_TICKS(200));
    esp_restart();
}

// --- MAIN EVENT HANDLER ---
static void mqtt_event_handler(void *handler_args, esp_event_base_t base, int32_t event_id, void *event_data)
{
    esp_mqtt_event_handle_t event = event_data;
    
    switch ((esp_mqtt_event_id_t)event_id) {
    case MQTT_EVENT_CONNECTED:
        ESP_LOGI(TAG, "MQTT Connected. Subscribing to Command Topic...");

        mqtt_send_device_status(NULL, "online");
        esp_mqtt_client_subscribe(client, s_mqtt_topic_command, 1);
        break;

    case MQTT_EVENT_DISCONNECTED:
        ESP_LOGW(TAG, "MQTT Disconnected.");
        break;

    case MQTT_EVENT_DATA:
        // 1. Check Topic
        if (strncmp(event->topic, s_mqtt_topic_command, event->topic_len) == 0) {
            
            // 2. Parse JSON
            cJSON *root = cJSON_Parse(event->data);
            if (root == NULL) {
                ESP_LOGE(TAG, "Failed to parse JSON command");
                return;
            }

            // 3. Extract Items
            cJSON *method_item = cJSON_GetObjectItem(root, "method");
            cJSON *mac_item = cJSON_GetObjectItem(root, "mac");

            // --- HUB-LEVEL COMMAND: FACTORY RESET / ERASE FLASH ---
            // Sent by the server when THIS device is deleted/de-provisioned.
            // No target sub-device MAC is required, so handle it up front.
            if (cJSON_IsString(method_item) &&
                strcmp(method_item->valuestring, "factory_reset") == 0) {

                ESP_LOGW(TAG, "🧹 FACTORY RESET / ERASE FLASH command received!");
                mqtt_send_command_response("factory_reset", "success",
                                           "Erasing flash and rebooting");

                // Defer the wipe + reboot so the ack can leave the device first.
                xTaskCreate(factory_reset_task, "factory_reset_task", 4096, NULL, 5, NULL);

                cJSON_Delete(root); // Critical: free before we bail out
                return;
            }

            uint8_t target_mac[6] = {0};
            bool mac_valid = false;

            // 4. Validate and Parse MAC
            if (cJSON_IsString(mac_item) && (strlen(mac_item->valuestring) == 17)) {
                int parsed = sscanf(mac_item->valuestring, "%hhx:%hhx:%hhx:%hhx:%hhx:%hhx",
                    &target_mac[0], &target_mac[1], &target_mac[2],
                    &target_mac[3], &target_mac[4], &target_mac[5]);
                
                if (parsed == 6) {
                    mac_valid = true;
                } else {
                    ESP_LOGE(TAG, "❌ Failed to parse MAC address bytes");
                }
            } else {
                ESP_LOGE(TAG, "❌ Missing or invalid 'mac' string (format AA:BB:CC:DD:EE:FF)");
            }

            // 5. Execute Command (Only if MAC is valid)
            if (mac_valid && cJSON_IsString(method_item)) {

                // --- CASE A: PAIRING ---
                if (strcmp(method_item->valuestring, "pair") == 0) {
                    cJSON *serial_item = cJSON_GetObjectItem(root, "serial");
                    
                    if (cJSON_IsString(serial_item)) {
                        char *s = serial_item->valuestring;
                        uint8_t serial_bytes[6] = {0};

                        // Ensure we have 12 hex chars (6 bytes)
                        if (strlen(s) >= 12) { 
                            for (int i = 0; i < 6; i++) {
                                sscanf(s + 2*i, "%02hhx", &serial_bytes[i]);
                            }
                            
                            ESP_LOGI(TAG, "🚀 Executing PAIR for MAC: %s", mac_item->valuestring);
                            ble_connect_and_send(target_mac, true, serial_bytes);
                        } else {
                            ESP_LOGE(TAG, "❌ Serial too short (Expected 12 hex chars)");
                        }
                    } else {
                        ESP_LOGE(TAG, "❌ Missing 'serial' for pair command");
                    }
                }
                
                // --- CASE B: RELAY STATE (Control) ---
                else if (strcmp(method_item->valuestring, "relay_state") == 0) {
                    cJSON *state_item = cJSON_GetObjectItem(root, "state"); // 1 or 0
                    
                    if (cJSON_IsNumber(state_item)) {
                        ESP_LOGI(TAG, "🚀 Executing CONTROL for MAC: %s, State: %d", 
                                mac_item->valuestring, state_item->valueint);
                        
                        uint8_t cmd_val = (uint8_t)state_item->valueint;
                        ble_connect_and_send(target_mac, false, &cmd_val);
                        
                    } else {
                        ESP_LOGE(TAG, "❌ Missing 'state' number for relay_state command");
                    }
                }

                // --- CASE C: FORGET RELAY (delete sub-device) ---
                else if (strcmp(method_item->valuestring, "forget_relay") == 0) {
                    ESP_LOGI(TAG, "🗑️ Executing FORGET_RELAY for MAC: %s", mac_item->valuestring);
                    ble_forget_relay(target_mac);
                }
            }

            // 6. CLEANUP (Critical!)
            cJSON_Delete(root);
        }
        break;

    default:
        break;
    }
}

void mqtt_app_start(void)
{
    if (client != NULL) return;

    // 1. Get Serial
    app_get_serial_number(gateway_serial, sizeof(gateway_serial));

    // 2. Generate Topics
    snprintf(s_mqtt_topic_telemetry, sizeof(s_mqtt_topic_telemetry), "hub/%s/telemetry/air_quality", gateway_serial);
    snprintf(s_mqtt_topic_command, sizeof(s_mqtt_topic_command), "hub/%s/command", gateway_serial);
    snprintf(s_mqtt_topic_response, sizeof(s_mqtt_topic_response), "hub/%s/response", gateway_serial);
    
    // --- NEW: Status Topic ---
    snprintf(s_mqtt_topic_status, sizeof(s_mqtt_topic_status), "hub/%s/status", gateway_serial);
    // -------------------------

    ESP_LOGI(TAG, "Subscribing to: %s", s_mqtt_topic_command);

    // Inside mqtt_app_start
    char will_payload[128];
    // We include the MAC just in case, but the Topic is our primary ID
    snprintf(will_payload, sizeof(will_payload), 
            "{\"mac\": \"%s\", \"status\": \"offline\", \"ts\": 0}", gateway_serial);

    esp_mqtt_client_config_t mqtt_cfg = {
        .broker.address.uri = MQTT_BROKER_URI,
        
        // Keep these high so the large file transfer doesn't time out
        .session.keepalive = 60,
        .network.timeout_ms = 30000, 
        
        .session.last_will = {
            .topic = s_mqtt_topic_status,
            .msg = will_payload,
            .msg_len = strlen(will_payload),
            .qos = 1,
            .retain = 1,
        },
        
        // CRITICAL FIX: Shrink this back down to 8KB. 
        // QoS 0 will stream the audio directly from your SPI buffer, 
        // so we only need this buffer for standard telemetry JSONs.
        .buffer.out_size = 8192, 
    };

    client = esp_mqtt_client_init(&mqtt_cfg);
    esp_mqtt_client_register_event(client, ESP_EVENT_ANY_ID, mqtt_event_handler, client);
    esp_mqtt_client_start(client);
}


void mqtt_publish_ai_audio(const char* ai_label, const uint8_t* raw_audio, size_t audio_len)
{
    if (client == NULL) return;

    // 1. Construct the Dynamic Topic: "hub/SERIAL/AI/glass_break"
    char topic[128];
    snprintf(topic, sizeof(topic), "hub/%s/AI/%s", gateway_serial, ai_label);

    // 2. Publish the raw binary data!
    // Using QoS 0 here is safer for massive payloads to prevent memory lockups
    int msg_id = esp_mqtt_client_publish(client, topic, (const char*)raw_audio, audio_len, 0, 0);

    if (msg_id != -1) {
        ESP_LOGI(TAG, "🎧 Audio Payload Sent to: %s (%d bytes)", topic, audio_len);
    } else {
        ESP_LOGE(TAG, "❌ Failed to publish AI Audio (Is out_buffer_size large enough?)");
    }
}

static void init_battery_adc(void)
{
    // 1. Initialize the ADC Unit
    adc_oneshot_unit_init_cfg_t init_config = {
        .unit_id = ADC_UNIT_1,
    };
    ESP_ERROR_CHECK(adc_oneshot_new_unit(&init_config, &adc1_handle));

    // 2. Configure the ADC Channel
    adc_oneshot_chan_cfg_t config = {
        .bitwidth = ADC_BITWIDTH_DEFAULT,
        .atten = BATT_ADC_ATTEN,
    };
    ESP_ERROR_CHECK(adc_oneshot_config_channel(adc1_handle, BATT_ADC_CHANNEL, &config));

    // 3. Initialize Hardware Calibration (Curve Fitting)
    adc_cali_curve_fitting_config_t cali_config = {
        .unit_id = ADC_UNIT_1,
        .atten = BATT_ADC_ATTEN,
        .bitwidth = ADC_BITWIDTH_DEFAULT,
    };
    esp_err_t ret = adc_cali_create_scheme_curve_fitting(&cali_config, &adc_cali_handle);
    if (ret == ESP_OK) {
        ESP_LOGI(TAG, "✅ ADC Calibration scheme initialized");
    } else {
        ESP_LOGW(TAG, "⚠️ ADC Calibration failed or unsupported, using raw data");
    }

    adc_initialized = true;
}

static int get_battery_level_percent(void)
{
    if (!adc_initialized) {
        init_battery_adc();
    }

    int adc_raw = 0;
    int sample_count = 10;
    long total_mv = 0;

    // Take multiple samples to smooth out hardware noise
    for (int i = 0; i < sample_count; i++) {
        ESP_ERROR_CHECK(adc_oneshot_read(adc1_handle, BATT_ADC_CHANNEL, &adc_raw));
        
        int mv = 0;
        if (adc_cali_handle) {
            ESP_ERROR_CHECK(adc_cali_raw_to_voltage(adc_cali_handle, adc_raw, &mv));
        } else {
            // Rough fallback if no calibration is found
            mv = (adc_raw * 3300) / 4095; 
        }
        total_mv += mv;
        vTaskDelay(pdMS_TO_TICKS(5));
    }

    int voltage_mv = total_mv / sample_count;

    // --- VOLTAGE DIVIDER MATH ---
    // V_batt = V_adc * (R1 + R2) / R2
    // R1 (Series) = 100k, R2 (Divider to Ground) = 300k
    // Multiplier = (100 + 300) / 300 = 1.3333
    float divider_multiplier = (100.0f + 300.0f) / 300.0f; 
    
    // Calculate the real battery voltage
    float real_voltage_v = (voltage_mv / 1000.0f) * divider_multiplier;

    ESP_LOGI(TAG, "🔋 ADC Input: %dmV | Real Battery: %.2fV", voltage_mv, real_voltage_v);

    // --- CONVERT TO PERCENTAGE ---
    // 4.2V is 100%, 3.2V is considered dead (0%)
    float max_v = 4.2f;
    float min_v = 3.2f;

    float percent = ((real_voltage_v - min_v) / (max_v - min_v)) * 100.0f;

    // Clamp the percentage strictly between 0 and 100
    if (percent > 100.0f) percent = 100.0f;
    if (percent < 0.0f) percent = 0.0f;

    return (int)percent;
}

void mqtt_publish_energy(const uint8_t *mac, const uint8_t *manuf_data, uint8_t len)
{
    ESP_LOGI(TAG, "🔍 RAW manuf_data (len=%d):", len);
    ESP_LOG_BUFFER_HEX(TAG, manuf_data, len);
    if (client == NULL) return;

    char topic[128];
    char hub_serial[13];
    app_get_serial_number(hub_serial, sizeof(hub_serial));
    snprintf(topic, sizeof(topic), "hub/%s/energy", hub_serial);

    // Relay MAC as identity
    char mac_str[13];
    snprintf(mac_str, sizeof(mac_str), "%02X%02X%02X%02X%02X%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

    // The 22-byte manuf_data: [0-1]=company id, [2-5]=msg id, [6-21]=ciphertext
    // Server needs msg_id (the CTR counter) + the 16-byte ciphertext.
    char msgid_str[9];   // 4 bytes -> 8 hex
    char cipher_str[33]; // 16 bytes -> 32 hex
    for (int i = 0; i < 4;  i++) sprintf(&msgid_str[i*2],  "%02X", manuf_data[2 + i]);
    for (int i = 0; i < 16; i++) sprintf(&cipher_str[i*2], "%02X", manuf_data[6 + i]);

    char payload[160];
    snprintf(payload, sizeof(payload),
             "{\"mac\":\"%s\",\"msg_id\":\"%s\",\"data\":\"%s\"}",
             mac_str, msgid_str, cipher_str);

    esp_mqtt_client_publish(client, topic, payload, 0, 1, 0);
    ESP_LOGI(TAG, "⚡ Energy forwarded for relay %s", mac_str);
}

// Updated signature — no new params, battery is read internally
void mqtt_publish_telemetry(float temp, float hum, float press, float gas_res, float co2, float iaq, float voc)
{
    if (client == NULL) return;

    time_t now;
    time(&now);

    if (now < 1600000000) {
        ESP_LOGW(TAG, "Time not synced yet (ts: %lld). Skipping telemetry publish.", (long long)now);
        return;
    }

    int battery = get_battery_level_percent();

    // Increased buffer: 256 was tight with all fields
    char payload[320];
    snprintf(payload, sizeof(payload),
             "{"
             "\"ts\": %lld, "
             "\"temp\": %.2f, "
             "\"hum\": %.2f, "
             "\"press\": %.2f, "
             "\"gas_res\": %.2f, "
             "\"co2\": %d, "
             "\"iaq\": %d, "
             "\"voc\": %.2f, "
             "\"battery\": %d"
             "}",
             (long long)now, temp, hum, press, gas_res,
             (int)co2, (int)iaq, voc, battery);

    int msg_id = esp_mqtt_client_publish(client, s_mqtt_topic_telemetry, payload, 0, 1, 1);

    if (msg_id != -1) {
        ESP_LOGI(TAG, "Published Telemetry: %s", payload);
    }
}

void mqtt_publish_motion_event(uint8_t *mac, uint8_t *nonce, uint8_t *ciphertext, uint8_t motion_state)
{
    if (client == NULL) return;

    // 1. Get Hub Serial (The Gateway's ID)
    char hub_serial[13];
    app_get_serial_number(hub_serial, sizeof(hub_serial));

    // 2. Construct Topic
    char topic[128];
    snprintf(topic, sizeof(topic), "hub/%s/motion_event", hub_serial);

    // 3. Convert Bytes to Hex Strings
    char mac_str[13];
    char nonce_str[17];   
    char cipher_str[33];  

    snprintf(mac_str, sizeof(mac_str), "%02X%02X%02X%02X%02X%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

    for(int i=0; i<8; i++) sprintf(&nonce_str[i*2], "%02X", nonce[i]);
    for(int i=0; i<16; i++) sprintf(&cipher_str[i*2], "%02X", ciphertext[i]);

    // 4. Timestamp
    time_t now;
    time(&now);

    // 5. Build JSON Payload
    char payload[300];
    snprintf(payload, sizeof(payload), 
             "{\"mac\": \"%s\", \"nonce\": \"%s\", \"data\": \"%s\", \"motion\": %d, \"ts\": %lld}", 
             mac_str, nonce_str, cipher_str, motion_state, (long long)now);

    // 6. Publish
    esp_mqtt_client_publish(client, topic, payload, 0, 1, 0);

    // --- UPDATED LOGGING: PRINT EVERYTHING ---
    ESP_LOGI(TAG, "🚀 SENT MOTION EVENT:");
    ESP_LOGI(TAG, "   Topic: %s", topic);
    ESP_LOGI(TAG, "   Payload: %s", payload);
}

void mqtt_send_device_status(uint8_t *mac_addr, const char *status)
{
    if (client == NULL) return;

    // 1. Convert MAC to String (AA:BB:CC...)
    char mac_str[18];
    if (mac_addr != NULL) {
        snprintf(mac_str, sizeof(mac_str), "%02X:%02X:%02X:%02X:%02X:%02X",
                 mac_addr[0], mac_addr[1], mac_addr[2], 
                 mac_addr[3], mac_addr[4], mac_addr[5]);
    } else {
        // Fallback if we want to report the Hub itself (pass NULL for mac)
        snprintf(mac_str, sizeof(mac_str), "%s", gateway_serial);
    }

    // 2. Get Timestamp
    time_t now;
    time(&now);

    // 3. Build JSON
    // Payload: {"mac": "24:6F:...", "status": "online", "ts": 16789000}
    char payload[128];
    snprintf(payload, sizeof(payload), 
             "{\"mac\": \"%s\", \"status\": \"%s\", \"ts\": %lld}", 
             mac_str, status, (long long)now);

    // 4. Publish
    // We use QoS 1 so we know it arrives. 
    // Retain = 0 (Optional: Set to 1 if you want the server to remember the last state immediately)
    esp_mqtt_client_publish(client, s_mqtt_topic_status, payload, 0, 1, 0);

    ESP_LOGI(TAG, "📢 Status Sent: %s -> %s", mac_str, status);
}
