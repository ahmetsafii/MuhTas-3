#include <stdio.h>
#include "nvs_flash.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

// --- Include our modular component headers ---
#include "i2c_peripherals.h"
#include "hdc1080.h"

#include "driver/spi_slave.h"
#include "esp_heap_caps.h"

#include "ble.h"
#include "wifi.h"
#include "mqtt.h"
#include "app_utils.h"

#include "esp_timer.h"
#include "bsec_interface.h"
#include "bsec_datatypes.h"

// --- SPI PINS FOR ESP32-C6 ---
#define SPI_SCLK_IO 2
#define SPI_CS_IO   3
#define SPI_MOSI_IO 22
#define SPI_MISO_IO 23
#define AI_HEADER_SIZE  16
#define AI_AUDIO_BYTES  88200          // 44100 samples * 2 bytes
#define AI_PAYLOAD_SIZE (AI_HEADER_SIZE + AI_AUDIO_BYTES)   // 88216

static const char *MAIN_TAG = "APP_MAIN";
static char device_serial_number[13];
static char device_secret_key[33]; 

// --- SENSOR READINESS FLAGS ---
static bool is_hdc1080_ready = false;
static bool is_bme688_ready = false;

static void sensor_read_task(void *pvParameters)
{
    const char *SENSOR_TAG = "BSEC_AI"; 

    // 1. Initialize BSEC Engine
    bsec_library_return_t bsec_status = bsec_init();
    if (bsec_status != BSEC_OK) {
        ESP_LOGE(SENSOR_TAG, "BSEC Init Failed! Error code: %d", bsec_status);
    }

    // 2. Subscribe to BSEC Outputs (IAQ, CO2, VOC, plus Compensated Temp/Hum as fallbacks)
    bsec_sensor_configuration_t requested_virtual_sensors[5] = {
        { .sensor_id = BSEC_OUTPUT_IAQ, .sample_rate = BSEC_SAMPLE_RATE_LP },
        { .sensor_id = BSEC_OUTPUT_CO2_EQUIVALENT, .sample_rate = BSEC_SAMPLE_RATE_LP },
        { .sensor_id = BSEC_OUTPUT_BREATH_VOC_EQUIVALENT, .sample_rate = BSEC_SAMPLE_RATE_LP },
        { .sensor_id = BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_TEMPERATURE, .sample_rate = BSEC_SAMPLE_RATE_LP },
        { .sensor_id = BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_HUMIDITY, .sample_rate = BSEC_SAMPLE_RATE_LP }
    };
    
    bsec_sensor_configuration_t required_sensor_settings[10];
    uint8_t n_required_sensor_settings = 10;
    
    bsec_update_subscription(requested_virtual_sensors, 5, required_sensor_settings, &n_required_sensor_settings);
    
    ESP_LOGI(SENSOR_TAG, "✅ BSEC Subscribed to IAQ, CO2, VOC, Temp, and Hum.");

    while (1)
    {
        float final_temp = 0.0, final_hum = 0.0, final_press = 0.0;
        float gas_res = 0.0, iaq = 0.0, co2 = 0.0, voc = 0.0;

        // BSEC requires a highly precise timestamp in Nanoseconds
        int64_t time_stamp_ns = esp_timer_get_time() * 1000;

        if (is_bme688_ready && bsec_status == BSEC_OK) {
            
            // 3. Ask BSEC what the heater settings should be right now
            bsec_bme_settings_t sensor_settings;
            bsec_sensor_control(time_stamp_ns, &sensor_settings);

            // 4. If BSEC demands a measurement, we trigger the BME688
            if (sensor_settings.trigger_measurement) {
                
                // Heat the gas plate EXACTLY as BSEC commands
                bme688_set_forced_mode(sensor_settings.heater_temperature, sensor_settings.heater_duration);
                
                // Wait for the plate to heat up (Duration + 20ms safety buffer)
                vTaskDelay(pdMS_TO_TICKS(sensor_settings.heater_duration + 20)); 

                bme688_data_t bme_data;
                if (bme688_read_data(&bme_data) == ESP_OK && bme_data.new_data) {
                    
                    // --- 1. GRAB RAW DATA FROM BME688 ---
                    float raw_temp = bme_data.temperature;
                    float raw_hum = bme_data.humidity;
                    final_press = bme_data.pressure;
                    gas_res = bme_data.gas_resistance;
                    
                    // --- 2. 🌟 CRITICAL FIX: OVERRIDE WITH HDC1080 ---
                    bool used_hdc = false;
                    if (is_hdc1080_ready) {
                        float hdc_t, hdc_h;
                        if (hdc1080_read_measurements(hdc1080_handle, &hdc_t, &hdc_h) == ESP_OK) {
                            ESP_LOGI(SENSOR_TAG, "🌡️ HDC1080 -> Temp: %.2f°C | Hum: %.2f%%", hdc_t, hdc_h);
                            
                            // Override the BME688's values with the highly precise HDC1080
                            raw_temp = hdc_t;
                            raw_hum = hdc_h;
                            used_hdc = true;
                        }
                    }

                    // Default final outputs to what we just measured (HDC1080 or Raw BME688)
                    final_temp = raw_temp;
                    final_hum = raw_hum;

                    // 3. Feed the accurate data back into the BSEC Brain
                    bsec_input_t inputs[4];
                    uint8_t num_inputs = 0;
                    
                    inputs[num_inputs].sensor_id = BSEC_INPUT_TEMPERATURE;
                    inputs[num_inputs].signal = raw_temp;
                    inputs[num_inputs].time_stamp = time_stamp_ns;
                    num_inputs++;
                    
                    inputs[num_inputs].sensor_id = BSEC_INPUT_HUMIDITY;
                    inputs[num_inputs].signal = raw_hum;
                    inputs[num_inputs].time_stamp = time_stamp_ns;
                    num_inputs++;

                    inputs[num_inputs].sensor_id = BSEC_INPUT_PRESSURE;
                    inputs[num_inputs].signal = final_press;
                    inputs[num_inputs].time_stamp = time_stamp_ns;
                    num_inputs++;

                    inputs[num_inputs].sensor_id = BSEC_INPUT_GASRESISTOR;
                    inputs[num_inputs].signal = gas_res;
                    inputs[num_inputs].time_stamp = time_stamp_ns;
                    num_inputs++;

                    bsec_output_t outputs[10];
                    uint8_t num_outputs = 10;
                    
                    // 4. Execute the BSEC Math Algorithms!
                    bsec_do_steps(inputs, num_inputs, outputs, &num_outputs);
                    
                    uint8_t iaq_accuracy = 0; 
                    
                    // 5. Extract our finished, human-readable data
                    for (int i = 0; i < num_outputs; i++) {
                        if (outputs[i].sensor_id == BSEC_OUTPUT_IAQ) {
                            iaq = outputs[i].signal;
                            iaq_accuracy = outputs[i].accuracy; 
                        }
                        if (outputs[i].sensor_id == BSEC_OUTPUT_CO2_EQUIVALENT) co2 = outputs[i].signal;
                        if (outputs[i].sensor_id == BSEC_OUTPUT_BREATH_VOC_EQUIVALENT) voc = outputs[i].signal;
                        
                        // 6. Safety Fallback: If HDC1080 failed, extract BSEC's compensated temp
                        if (!used_hdc) {
                            if (outputs[i].sensor_id == BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_TEMPERATURE) final_temp = outputs[i].signal;
                            if (outputs[i].sensor_id == BSEC_OUTPUT_SENSOR_HEAT_COMPENSATED_HUMIDITY) final_hum = outputs[i].signal;
                        }
                    }

                    // Update the log to print the accuracy score
                    ESP_LOGI(SENSOR_TAG, "📊 IAQ: %.0f (Acc: %d) | CO2: %.0f ppm | VOC: %.2f | Temp: %.1f°C", 
                            iaq, iaq_accuracy, co2, voc, final_temp);
                    
                    // 7. Publish the beautiful real data to Node.js!
                    mqtt_publish_telemetry(final_temp, final_hum, final_press, gas_res, co2, iaq, voc);
                }
            }
            
            // 8. Go to sleep EXACTLY until BSEC needs its next reading
            int64_t current_time_ns = esp_timer_get_time() * 1000;
            int64_t sleep_ns = sensor_settings.next_call - current_time_ns;
            
            if (sleep_ns > 0) {
                vTaskDelay(pdMS_TO_TICKS(sleep_ns / 1000000));
            } else {
                vTaskDelay(pdMS_TO_TICKS(10)); // Safety yield
            }

        } else {
            // Fallback: If BME688 is missing, just use HDC1080 as a simple thermometer
            if (is_hdc1080_ready) {
                hdc1080_read_measurements(hdc1080_handle, &final_temp, &final_hum);
                ESP_LOGI(SENSOR_TAG, "✅ [FALLBACK] Temp: %.1f | Hum: %.1f", final_temp, final_hum);
                mqtt_publish_telemetry(final_temp, final_hum, 0, 0, 0, 0, 0);
            }
            vTaskDelay(pdMS_TO_TICKS(5000));
        }
    }
}

static void spi_audio_receiver_task(void *pvParameters)
{
    const char *SPI_TAG = "SPI_AUDIO";
    esp_err_t ret;

    spi_bus_config_t buscfg = {
        .mosi_io_num = SPI_MOSI_IO,
        .miso_io_num = SPI_MISO_IO,
        .sclk_io_num = SPI_SCLK_IO,
        .quadwp_io_num = -1,
        .quadhd_io_num = -1,
        .max_transfer_sz = AI_PAYLOAD_SIZE + 8, 
    };

    spi_slave_interface_config_t slvcfg = {
        .mode = 0, 
        .spics_io_num = SPI_CS_IO,
        .queue_size = 3,
        .flags = 0,
    };

    ret = spi_slave_initialize(SPI2_HOST, &buscfg, &slvcfg, SPI_DMA_CH_AUTO);
    if (ret != ESP_OK) {
        ESP_LOGE(SPI_TAG, "Failed to initialize SPI Slave!");
        vTaskDelete(NULL);
    }

    ESP_LOGI(SPI_TAG, "SPI Slave listening on CS:3, CLK:2, MOSI:22, MISO:23...");

    WORD_ALIGNED_ATTR uint8_t *recvbuf = (uint8_t *)heap_caps_malloc(AI_PAYLOAD_SIZE, MALLOC_CAP_DMA);
    if (recvbuf == NULL) {
        ESP_LOGE(SPI_TAG, "Failed to allocate DMA buffer!");
        vTaskDelete(NULL);
    }

    spi_slave_transaction_t t;

    while (1) {
        memset(recvbuf, 0, AI_PAYLOAD_SIZE);
        memset(&t, 0, sizeof(t));
        t.length = AI_PAYLOAD_SIZE * 8; 
        t.rx_buffer = recvbuf;

        if (spi_slave_transmit(SPI2_HOST, &t, portMAX_DELAY) == ESP_OK) {
            char ai_label[17] = {0};
            memcpy(ai_label, recvbuf, 16);
            ESP_LOGW(SPI_TAG, "🚨 AI ALARM RECEIVED: %s", ai_label);
            
            uint8_t *audio_data = recvbuf + AI_HEADER_SIZE;
            mqtt_publish_ai_audio(ai_label, audio_data, AI_AUDIO_BYTES);   // 88200, not 32000
        }
    }
}


void app_main(void)
{
    esp_err_t ret;

    ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);
    ESP_LOGI(MAIN_TAG, "NVS Initialized.");

    app_get_serial_number(device_serial_number, sizeof(device_serial_number));
    
    // if (get_secret_key_from_nvs(device_secret_key, sizeof(device_secret_key))) {
    //     ESP_LOGI(MAIN_TAG, "✅ DEVICE PROVISIONED. Serial: %s", device_serial_number);
    // } else {
    //     ESP_LOGE(MAIN_TAG, "❌ DEVICE NOT PROVISIONED! Key missing from NVS.");
    // }
 
    // --- I2C & Sensor Setup ---
    ESP_LOGI(MAIN_TAG, "Initializing Central I2C Bus...");
    ESP_ERROR_CHECK(i2c_master_init());

    ESP_LOGW(MAIN_TAG, "--- STARTING I2C SCANNER ---");
    int devices_found = 0;
    for (uint16_t addr = 1; addr < 128; addr++) {
        // Probe each address with a 100ms timeout
        if (i2c_master_probe(bus_handle, addr, 100) == ESP_OK) {
            ESP_LOGW(MAIN_TAG, "✅ DEVICE FOUND AT ADDRESS: 0x%02X", addr);
            devices_found++;
        }
    }
    if (devices_found == 0) {
        ESP_LOGE(MAIN_TAG, "❌ NO I2C DEVICES FOUND! Check wiring, power, and try swapping SDA/SCL.");
    } else {
        ESP_LOGI(MAIN_TAG, "--- SCAN COMPLETE ---");
    }


    ESP_LOGI(MAIN_TAG, "Initializing Sensors...");
    
    if (hdc1080_init(hdc1080_handle) == ESP_OK) {
        is_hdc1080_ready = true;
        ESP_LOGI(MAIN_TAG, "✅ HDC1080 Initialized.");
    } else {
        ESP_LOGW(MAIN_TAG, "⚠️ HDC1080 not found, skipping.");
    }

    if (bme688_init() == ESP_OK) {
        is_bme688_ready = true;
        ESP_LOGI(MAIN_TAG, "✅ BME688 Initialized.");
    } else {
        ESP_LOGW(MAIN_TAG, "⚠️ BME688 not found, skipping.");
    }

    // --- Network and Logic Initialization ---
    char ssid[33] = {0};
    char pass[65] = {0};
    ESP_LOGI(MAIN_TAG, "Starting BLE Stack...");
    ble_app_init();

    if (app_utils_is_device_owned() && app_utils_get_wifi_credentials(ssid, pass)) {
        
        ESP_LOGI(MAIN_TAG, "Starting WiFi & MQTT...");
        wifi_init_sta(ssid, pass); 

        // Start Sensor Task UNCONDITIONALLY as long as at least one sensor works
        if (is_hdc1080_ready || is_bme688_ready) {
            xTaskCreate(sensor_read_task, "sensor_read_task", 4096, NULL, 5, NULL);
            ESP_LOGI(MAIN_TAG, "Sensor reading task started.");
        } else {
            ESP_LOGE(MAIN_TAG, "❌ No sensors found! Sensor task aborted.");
        }
        
        xTaskCreate(spi_audio_receiver_task, "spi_audio_task", 4096, NULL, 6, NULL);
        ESP_LOGI(MAIN_TAG, "SPI Audio AI task started.");

    } else {
        ESP_LOGW(MAIN_TAG, "⚠️ DEVICE NOT PROVISIONED. Entering BLE Mode only.");
        ble_app_init(); 
    }

    ESP_LOGI(MAIN_TAG, "All modules initialized. app_main running.");
}