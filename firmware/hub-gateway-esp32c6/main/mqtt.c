/*
 * mqtt.c
 *
 * Description: Manages the MQTT client connection and subscriptions.
 */

#include "mqtt.h"
#include "esp_log.h"
#include "mqtt_client.h"
#include <string.h>
#include <stdio.h>
#include "esp_event.h"

// --- Include our other module headers ---
#include "wifi.h"       // To wait for WIFI_CONNECTED_BIT
#include "app_utils.h"  // To get the serial number

// --- 1. NEW INCLUDES ---
#include "cJSON.h"      // For parsing JSON
#include "ble.h"        // For controlling the relay
// --- ---

// --- 1. SET YOUR MQTT DETAILS HERE ---
#define MQTT_BROKER_URI     "mqtt://192.168.1.157:1883"
#define MQTT_TOPIC_FORMAT   "hubs/%s/commands" // %s will be replaced by the serial number
#define MQTT_TOPIC_TELEMETRY_FORMAT "hubs/%s/telemetry" // <-- ADD THIS LINE
#define MQTT_TOPIC_EVENTS_FORMAT "hubs/%s/events"
#define MQTT_TOPIC_HUB_STATUS "hubs/status"
// --- ---

#define MQTT_PAYLOAD_ONLINE   "{\"serial\":\"%s\",\"status\":\"online\"}"
#define MQTT_PAYLOAD_OFFLINE  "{\"serial\":\"%s\",\"status\":\"offline\"}"

// 1. Create the LWT topic and payload strings
static char lwt_topic[64];
static char lwt_payload[64];


static const char *TAG = "MQTT_CLIENT";
static esp_mqtt_client_handle_t client;
static char device_serial_number[13]; // 12 chars for MAC + 1 for null terminator


static void log_error_if_nonzero(const char *message, int error_code)
{
    if (error_code != 0) {
        ESP_LOGE(TAG, "Last error %s: 0x%x", message, error_code);
    }
}

// Forward declaration for the event handler
static void mqtt_event_handler(void *handler_args, esp_event_base_t base, int32_t event_id, void *event_data);


/**
 * @brief Publishes telemetry data to the hub's telemetry topic.
 * This function is thread-safe and can be called from any task.
 */
void mqtt_publish_telemetry(float temp, float hum)
{
    if (!client) {
        ESP_LOGE(TAG, "MQTT client not initialized. Cannot publish telemetry.");
        return;
    }

    // 1. Create JSON object
    cJSON *root = cJSON_CreateObject();
    if (root == NULL) {
        ESP_LOGE(TAG, "Failed to create cJSON object.");
        return;
    }

    // 2. Add data to JSON
    // These keys (e.g., "event", "temp_c") must match what your server expects
    cJSON_AddStringToObject(root, "event", "air_quality");
    cJSON_AddStringToObject(root, "source_sn", device_serial_number);
    
    // Real data
    cJSON_AddNumberToObject(root, "temp_c", temp);
    cJSON_AddNumberToObject(root, "rh_pct", hum);
    
    // Placeholder data (as you requested)
    cJSON_AddNumberToObject(root, "aqi", 40);
    cJSON_AddNumberToObject(root, "pm25_ugm3", 10.5);
    cJSON_AddNumberToObject(root, "tvoc_ppb", 100);
    cJSON_AddNumberToObject(root, "co2eq_ppm", 450);


    // 3. Convert JSON to a string
    char *payload_str = cJSON_PrintUnformatted(root);
    if (payload_str == NULL) {
        ESP_LOGE(TAG, "Failed to print cJSON to string.");
        cJSON_Delete(root);
        return;
    }

    // 4. Create the topic string
    char telemetry_topic[80];
    snprintf(telemetry_topic, sizeof(telemetry_topic), MQTT_TOPIC_TELEMETRY_FORMAT, device_serial_number);

    // 5. Publish the message
    // QoS 0 is "fire and forget", which is fine for high-frequency telemetry.
    // Set to 1 if you need guaranteed delivery.
    int msg_id = esp_mqtt_client_publish(client, telemetry_topic, payload_str, 0, 0, 0);

    if (msg_id == -1) {
        ESP_LOGE(TAG, "Failed to publish telemetry. Queue is full or client not connected.");
    } else {
        ESP_LOGI(TAG, "Published telemetry to %s, msg_id=%d", telemetry_topic, msg_id);
    }

    // 6. Clean up
    cJSON_Delete(root);
    free(payload_str);
}

// In mqtt.c

// ... (at the end of the file) ...

/**
 * @brief Publishes the confirmed state of a relay to the server.
 */
void mqtt_publish_relay_status(const char *relay_sn, const char *state)
{
    if (!client) {
        ESP_LOGE(TAG, "MQTT client not initialized. Cannot publish relay status.");
        return;
    }

    // 1. Create JSON object
    cJSON *root = cJSON_CreateObject();
    if (root == NULL) {
        ESP_LOGE(TAG, "Failed to create cJSON object for relay status.");
        return;
    }

    // 2. Add data to JSON (using the format expected by statusHandler.js)
    cJSON_AddStringToObject(root, "serial", relay_sn);
    cJSON_AddStringToObject(root, "status", state); // "on" or "off"

    // 3. Convert JSON to a string
    char *payload_str = cJSON_PrintUnformatted(root);
    if (payload_str == NULL) {
        ESP_LOGE(TAG, "Failed to print cJSON to string.");
        cJSON_Delete(root);
        return;
    }

    // 4. Publish the message to the *same* status topic the hub uses
    //    We use QoS 1 (at least once) and Retain = true.
    //    Your statusHandler.js will pick this up.
    int msg_id = esp_mqtt_client_publish(client, MQTT_TOPIC_HUB_STATUS, payload_str, 0, 1, true);

    if (msg_id == -1) {
        ESP_LOGE(TAG, "Failed to publish relay status for %s.", relay_sn);
    } else {
        ESP_LOGI(TAG, "Published relay status: %s is %s", relay_sn, state);
    }

    // 5. Clean up
    cJSON_Delete(root);
    free(payload_str);
}

// Add this entire function to the end of mqtt.c

/**
 * @brief Publishes the connection status of a sub-device (like a relay).
 */
void mqtt_publish_connection_status(const char *device_sn, const char *status)
{
    if (!client) {
        ESP_LOGE(TAG, "MQTT client not initialized. Cannot publish connection status.");
        return;
    }

    // 1. Create JSON object
    cJSON *root = cJSON_CreateObject();
    if (root == NULL) {
        ESP_LOGE(TAG, "Failed to create cJSON object for connection status.");
        return;
    }

    // 2. Add data to JSON (using the format expected by statusHandler.js)
    cJSON_AddStringToObject(root, "serial", device_sn);
    cJSON_AddStringToObject(root, "status", status); // "online" or "offline"

    // 3. Convert JSON to a string
    char *payload_str = cJSON_PrintUnformatted(root);
    if (payload_str == NULL) {
        ESP_LOGE(TAG, "Failed to print cJSON to string.");
        cJSON_Delete(root);
        return;
    }

    // 4. Publish to the main hub status topic
    // Your statusHandler.js listens to this topic for all device updates.
    // We use QoS 1 and Retain = true, so the server always has the last known status.
    int msg_id = esp_mqtt_client_publish(client,
                                        MQTT_TOPIC_HUB_STATUS,
                                        payload_str,
                                        0, // length (0 means auto)
                                        1, // QoS
                                        true // Retain
    );

    if (msg_id == -1) {
        ESP_LOGE(TAG, "Failed to publish connection status for %s.", device_sn);
    } else {
        ESP_LOGI(TAG, "Published Connection Status: %s is %s", device_sn, status);
    }

    // 5. Clean up
    cJSON_Delete(root);
    free(payload_str);
}

void mqtt_publish_motion_event(const uint8_t *beacon_nonce, const uint8_t *beacon_ciphertext, uint8_t motion_state)
{
    if (!client) {
        ESP_LOGE(TAG, "MQTT client not initialized. Cannot publish motion event.");
        return;
    }

    // 1. Convert nonce to hex string (8 bytes -> 16 chars + null)
    char nonce_str[17];
    for (int i = 0; i < 8; i++) {
        sprintf(nonce_str + (i * 2), "%02X", beacon_nonce[i]);
    }

    // 2. Convert ciphertext to hex string (16 bytes -> 32 chars + null)
    char ciphertext_str[33];
    for (int i = 0; i < 16; i++) {
        sprintf(ciphertext_str + (i * 2), "%02X", beacon_ciphertext[i]);
    }

    // 3. Create JSON object
    cJSON *root = cJSON_CreateObject();
    if (root == NULL) {
        ESP_LOGE(TAG, "Failed to create cJSON object for motion event.");
        return;
    }

    // 4. Add data to JSON
    cJSON_AddStringToObject(root, "event", "motion_detected");
    cJSON_AddStringToObject(root, "nonce", nonce_str); // <-- NEW
    cJSON_AddStringToObject(root, "ciphertext", ciphertext_str); // <-- NEW
    cJSON_AddNumberToObject(root, "motion_state", motion_state);

    // 5. Convert JSON to a string
    char *payload_str = cJSON_PrintUnformatted(root);
    // ... (rest of the function: create topic, publish, and clean up) ...

    // ... (rest of your function: create topic, publish, clean up) ...
    // 5. Create the topic string
    char event_topic[80];
    snprintf(event_topic, sizeof(event_topic), MQTT_TOPIC_EVENTS_FORMAT, device_serial_number);

    // 6. Publish the message
    int msg_id = esp_mqtt_client_publish(client, event_topic, payload_str, 0, 0, 0);

    if (msg_id == -1) {
        ESP_LOGE(TAG, "Failed to publish motion event.");
    } else {
        ESP_LOGI(TAG, "Published motion event to %s", event_topic);
    }

    // 7. Clean up
    cJSON_Delete(root);
    free(payload_str);
}

void mqtt_app_start(void)
{
    ESP_LOGI(TAG, "Waiting for Wi-Fi connection...");
    
    // ... (wait for wifi) ...
    xEventGroupWaitBits(wifi_event_group, WIFI_CONNECTED_BIT, pdFALSE, pdFALSE, portMAX_DELAY);

    ESP_LOGI(TAG, "Wi-Fi connected! Starting MQTT client...");

    // Get the serial number to use as the client ID
    app_get_serial_number(device_serial_number, sizeof(device_serial_number));
    ESP_LOGI(TAG, "Using Client ID: %s", device_serial_number);

    // --- 3. MOVED SNPRINTF CALLS HERE ---
    // Create the LWT topic and payload strings NOW that we have the serial number
    snprintf(lwt_topic, sizeof(lwt_topic), MQTT_TOPIC_HUB_STATUS);
    snprintf(lwt_payload, sizeof(lwt_payload), MQTT_PAYLOAD_OFFLINE, device_serial_number);
    // --- END MOVED CODE ---



    const esp_mqtt_client_config_t mqtt_cfg = {
        .broker.address.uri = MQTT_BROKER_URI,
        .credentials.client_id = device_serial_number,
        .session.last_will = {
            .topic = lwt_topic,
            .msg = lwt_payload,
            .qos = 1,
            .retain = true 
        }
    };

    client = esp_mqtt_client_init(&mqtt_cfg);
    esp_mqtt_client_register_event(client, ESP_EVENT_ANY_ID, mqtt_event_handler, NULL);
    esp_mqtt_client_start(client);
}


static void mqtt_event_handler(void *handler_args, esp_event_base_t base, int32_t event_id, void *event_data)
{
    ESP_LOGD(TAG, "Event dispatched from event loop base=%s, event_id=%d", base, (int)event_id);
    esp_mqtt_event_handle_t event = event_data;
    
    switch ((esp_mqtt_event_id_t)event_id) {
    case MQTT_EVENT_CONNECTED:
        ESP_LOGI(TAG, "MQTT_EVENT_CONNECTED");
        
        char commands_topic[64];
        snprintf(commands_topic, sizeof(commands_topic), MQTT_TOPIC_FORMAT, device_serial_number);

        ESP_LOGI(TAG, "Subscribing to topic: %s", commands_topic);
        int msg_id = esp_mqtt_client_subscribe(client, commands_topic, 1); // QoS 1
        ESP_LOGI(TAG, "Sent subscribe successful, msg_id=%d", msg_id);

        // --- This code is now correct because MQTT_PAYLOAD_ONLINE is defined ---
        char online_payload[64];
        snprintf(online_payload, sizeof(online_payload), MQTT_PAYLOAD_ONLINE, device_serial_number);
        
        esp_mqtt_client_publish(client,
                                MQTT_TOPIC_HUB_STATUS,
                                online_payload,
                                0, // length
                                1, // QoS
                                true // Retain
        );
        ESP_LOGI(TAG, "Published 'online' birth message to %s", MQTT_TOPIC_HUB_STATUS);

    break;

    case MQTT_EVENT_DISCONNECTED:
        ESP_LOGI(TAG, "MQTT_EVENT_DISCONNECTED");
        break;

    case MQTT_EVENT_SUBSCRIBED:
        ESP_LOGI(TAG, "MQTT_EVENT_SUBSCRIBED, msg_id=%d", event->msg_id);
        break;

    // ... other cases ...

    case MQTT_EVENT_DATA: { // <-- Note: Added braces { } to create a new scope
        ESP_LOGI(TAG, "MQTT_EVENT_DATA");
        ESP_LOGW(TAG, "Received command on topic: %.*s", event->topic_len, event->topic);
        ESP_LOGW(TAG, "Data: %.*s", event->data_len, event->data);
        

        ESP_LOGW(TAG, "Received command on topic: %.*s", event->topic_len, event->topic);
        ESP_LOGW(TAG, "Data: %.*s", event->data_len, event->data);
        // --- 2. NEW JSON PARSING LOGIC ---
        
        cJSON *root = cJSON_ParseWithLength(event->data, event->data_len);
        if (root == NULL) {
            ESP_LOGE(TAG, "Failed to parse JSON");
            return;
        }

        cJSON *command = cJSON_GetObjectItem(root, "command");
        if (cJSON_IsString(command) && (strcmp(command->valuestring, "control_subdevice_state") == 0)) {
            
            cJSON *target_sn = cJSON_GetObjectItem(root, "target_sn");
            cJSON *value = cJSON_GetObjectItem(root, "value");

            if (cJSON_IsString(target_sn) && cJSON_IsString(value)) {
                // We have a valid command!
                uint8_t state_to_set = 0x00; // Default to OFF
                if (strcmp(value->valuestring, "on") == 0) {
                    state_to_set = 0x01;
                }

                ESP_LOGI(TAG, "Setting target relay %s to state %d", target_sn->valuestring, state_to_set);

                // --- THIS IS THE NEW LOGIC ---
                // Pass the target SN and state to the BLE module
                ble_client_set_target_relay(target_sn->valuestring, state_to_set);
                // ---
            
            } else {
                ESP_LOGE(TAG, "Invalid control_subdevice_state payload. Missing 'target_sn' or 'value'.");
            }
        }

        cJSON_Delete(root);
        
        // --- END OF NEW LOGIC ---
        
        break;
    } // <-- End of case
        
    case MQTT_EVENT_ERROR:
        ESP_LOGI(TAG, "MQTT_EVENT_ERROR");
        if (event->error_handle->error_type == MQTT_ERROR_TYPE_TCP_TRANSPORT) {
            log_error_if_nonzero("reported from esp-tls", event->error_handle->esp_tls_last_esp_err);
            log_error_if_nonzero("reported from tls stack", event->error_handle->esp_tls_stack_err);
            log_error_if_nonzero("captured as transport's socket errno",  event->error_handle->esp_transport_sock_errno);
            ESP_LOGI(TAG, "Last errno string (%s)", strerror(event->error_handle->esp_transport_sock_errno));
        }
        break;
        
    default:
        ESP_LOGI(TAG, "Other event id:%d", event->event_id);
        break;
    }
}