#include <stdio.h>
#include "nvs_flash.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/i2c_master.h"


// --- Include all our modules ---
#include "hdc1080.h"
#include "ble.h"
#include "wifi.h"
#include "mqtt.h"
#include "app_utils.h"

#define I2C_MASTER_SCL_IO           21        // GPIO for SCL
#define I2C_MASTER_SDA_IO           20        // GPIO for SDA
#define I2C_MASTER_NUM              I2C_NUM_0 // I2C port number
#define I2C_MASTER_FREQ_HZ          100000    // 100kHz
#define HDC1080_SENSOR_ADDR         0x40      // From datasheet

static i2c_master_bus_handle_t bus_handle;
static i2c_master_dev_handle_t dev_handle;

static const char *MAIN_TAG = "APP_MAIN";
static const char *I2C_TAG = "I2C_TAG";
static const char *I2C_PROBE_TAG = "I2C_PROBE";
static char device_serial_number[13];

static void probe_i2c_bus(void)
{
    ESP_LOGI(I2C_PROBE_TAG, "Probing I2C bus for device at 0x%02X...", HDC1080_SENSOR_ADDR);
    
    // i2c_master_probe is a built-in ESP-IDF function to check for an ACK
    esp_err_t err = i2c_master_probe(bus_handle, HDC1080_SENSOR_ADDR, 500); // 500ms timeout

    if (err == ESP_OK) {
        ESP_LOGI(I2C_PROBE_TAG, "SUCCESS: Device found at address 0x%02X (HDC1080)!", HDC1080_SENSOR_ADDR);
    } else if (err == ESP_ERR_TIMEOUT) {
        ESP_LOGE(I2C_PROBE_TAG, "FAILURE (Timeout): Device at 0x%02X did not respond (NACK).", HDC1080_SENSOR_ADDR);
        ESP_LOGE(I2C_PROBE_TAG, "Please check wiring, power, and pull-up resistors.");
    } else {
        ESP_LOGE(I2C_PROBE_TAG, "FAILURE: I2C probe failed. Error: %s", esp_err_to_name(err));
    }
}

static void sensor_read_task(void *pvParameters)
{
    float temperature = 0.0;
    float humidity = 0.0;
    const char *SENSOR_TAG = "SENSOR_READ"; 

    while (1)
    {
        esp_err_t ret = hdc1080_read_measurements(dev_handle, &temperature, &humidity);

        if (ret == ESP_OK)
        {
            // Log the successful reading
            ESP_LOGI(SENSOR_TAG, "Temperature: %.2f°C, Humidity: %.2f%%", temperature, humidity);
            
            // --- THIS IS THE CHANGE ---
            // Call our new function from mqtt.c to send the data
            mqtt_publish_telemetry(temperature, humidity);
            // --- END OF CHANGE ---
        }
        else
        {
            ESP_LOGE(SENSOR_TAG, "Failed to read measurements: %s", esp_err_to_name(ret));
        }

        // Wait for 5 seconds before the next reading
        vTaskDelay(pdMS_TO_TICKS(5000));
    }
}

void app_main(void)
{
    esp_err_t ret;

    // Initialize NVS.
    ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    ESP_LOGI(MAIN_TAG, "NVS Initialized.");

    i2c_master_bus_config_t i2c_mst_config = {
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .i2c_port = I2C_MASTER_NUM,
        .scl_io_num = I2C_MASTER_SCL_IO,
        .sda_io_num = I2C_MASTER_SDA_IO,
        .glitch_ignore_cnt = 7, // Default from Espressif examples
        .flags.enable_internal_pullup = true, // Enable if you don't have external pull-ups
    };

    ESP_LOGI(I2C_TAG, "Initializing I2C master bus...");
    ESP_ERROR_CHECK(i2c_new_master_bus(&i2c_mst_config, &bus_handle));

    // probe_i2c_bus();

    // 2. I2C Device Configuration (for HDC1080)
    i2c_device_config_t dev_cfg = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7,
        .device_address = HDC1080_SENSOR_ADDR, // Using 0x40 from datasheet
        .scl_speed_hz = I2C_MASTER_FREQ_HZ,
    };

    ESP_LOGI(I2C_TAG, "Adding HDC1080 device to bus...");
    ESP_ERROR_CHECK(i2c_master_bus_add_device(bus_handle, &dev_cfg, &dev_handle));
    
    ESP_LOGI(I2C_TAG, "I2C bus and device configured successfully.");

    // Now that the I2C device is added, initialize the HDC1080 sensor
    ESP_LOGI(MAIN_TAG, "Initializing HDC1080 Sensor...");
    esp_err_t sensor_ret = hdc1080_init(dev_handle);
    if (sensor_ret != ESP_OK) {
        ESP_LOGE(MAIN_TAG, "HDC1080 sensor init failed!");
        // We will not start the sensor task if init fails
    }
    ESP_LOGI(MAIN_TAG, "HDC1080 Initialized successfully.");

    // --- Start our modules ---
    
    ESP_LOGI(MAIN_TAG, "Starting Wi-Fi...");
    wifi_init_sta(); // Starts connection and returns

    ESP_LOGI(MAIN_TAG, "Starting MQTT Client...");
    
    // --- THIS IS THE FIX ---
    // We call the function directly, just as you suggested.
    // It will block app_main until Wi-Fi is connected.
    mqtt_app_start();
    // --- END FIX ---


    ESP_LOGI(MAIN_TAG, "Starting BLE Client...");
    ble_client_init();

    app_get_serial_number(device_serial_number, sizeof(device_serial_number));
    ESP_LOGI(MAIN_TAG, "Using Client ID: %s", device_serial_number);

    if (sensor_ret == ESP_OK)
    {
        // Create and start the sensor reading task
        xTaskCreate(sensor_read_task,    // Task function
                    "sensor_read_task",  // Name of the task
                    4096,                // Stack size in words (4KB)
                    NULL,                // Task input parameter (not used)
                    5,                   // Priority of the task
                    NULL);               // Task handle (not used)
        ESP_LOGI(MAIN_TAG, "Sensor reading task started.");
    }

    ESP_LOGI(MAIN_TAG, "All modules initialized. app_main running.");
    // app_main will now exit, but all background services (BLE, Wi-Fi, MQTT)
    // are running correctly.
}