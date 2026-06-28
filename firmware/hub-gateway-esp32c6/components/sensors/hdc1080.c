#include "i2c_peripherals.h"
#include "hdc1080.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

#define TAG "HDC1080_DRIVER"
#define I2C_TIMEOUT_MS 1000 // Timeout for I2C transactions

/**
 * @brief Write 16 bits of data to a register
 */
static esp_err_t hdc1080_write_register(i2c_master_dev_handle_t dev_handle, uint8_t reg_addr, uint16_t data)
{
    uint8_t write_buf[3] = {reg_addr, (uint8_t)(data >> 8), (uint8_t)(data & 0xFF)};
    
    return i2c_master_transmit(dev_handle, write_buf, 3, I2C_TIMEOUT_MS);
}

/**
 * @brief Read 16 bits of data from a register
 */
static esp_err_t hdc1080_read_register(i2c_master_dev_handle_t dev_handle, uint8_t reg_addr, uint16_t *data)
{
    uint8_t read_buf[2];
    
    // i2c_master_transmit_receive does a write (reg_addr) then a read (2 bytes)
    // This is the standard I2C pattern for reading a register
    esp_err_t ret = i2c_master_transmit_receive(dev_handle, 
                                                &reg_addr, 1, 
                                                read_buf, 2, 
                                                I2C_TIMEOUT_MS);
    if (ret == ESP_OK) {
        *data = (read_buf[0] << 8) | read_buf[1];
    }
    return ret;
}

/**
 * @brief Public Functions
 */

esp_err_t hdc1080_init(i2c_master_dev_handle_t dev_handle)
{
    // Wait for sensor power-up (max 15ms)
    vTaskDelay(pdMS_TO_TICKS(15));

    uint16_t manuf_id, device_id;

    esp_err_t ret = hdc1080_read_register(dev_handle, HDC1080_REG_MANUF_ID, &manuf_id);
    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to read Manufacturer ID");
        return ESP_FAIL;
    }
    if (manuf_id != HDC1080_MANUF_ID_VAL) {
        ESP_LOGE(TAG, "Invalid Manufacturer ID: 0x%04X", manuf_id);
        return ESP_FAIL;
    }

    ret = hdc1080_read_register(dev_handle, HDC1080_REG_DEVICE_ID, &device_id);
    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to read Device ID");
        return ESP_FAIL;
    }
    if (device_id != HDC1080_DEVICE_ID_VAL) {
        ESP_LOGE(TAG, "Invalid Device ID: 0x%04X", device_id);
        return ESP_FAIL;
    }

    ESP_LOGI(TAG, "HDC1080 found! Manuf ID: 0x%04X, Device ID: 0x%04X", manuf_id, device_id);

    // Apply default configuration
    hdc1080_config_t default_config = {
        .mode = HDC1080_MODE_BOTH,
        .temp_res = HDC1080_TRES_14BIT,
        .hum_res = HDC1080_HRES_14BIT,
        .heater = false
    };

    return hdc1080_configure(dev_handle, &default_config);
}

esp_err_t hdc1080_configure(i2c_master_dev_handle_t dev_handle, const hdc1080_config_t *config)
{
    uint16_t config_val = 0;

    // Set Acquisition Mode (Bit 12)
    if (config->mode == HDC1080_MODE_BOTH) {
        config_val |= (1 << 12);
    }
    
    // Set Temperature Resolution (Bit 10)
    if (config->temp_res == HDC1080_TRES_11BIT) {
        config_val |= (1 << 10);
    }

    // Set Humidity Resolution (Bits 9:8)
    config_val |= (config->hum_res << 8);
    
    // Set Heater (Bit 13)
    if (config->heater) {
        config_val |= (1 << 13);
    }
    
    ESP_LOGI(TAG, "Writing configuration: 0x%04X", config_val);
    return hdc1080_write_register(dev_handle, HDC1080_REG_CONFIG, config_val);
}

esp_err_t hdc1080_read_measurements(i2c_master_dev_handle_t dev_handle, float *temperature, float *humidity)
{
    esp_err_t ret;
    
    // 1. Trigger measurement by writing pointer to 0x00
    uint8_t trigger_cmd = HDC1080_REG_TEMP;
    ret = i2c_master_transmit(dev_handle, &trigger_cmd, 1, I2C_TIMEOUT_MS);
    
    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to trigger measurement");
        return ret;
    }

    // 2. Wait for conversion to complete
    vTaskDelay(pdMS_TO_TICKS(HDC1080_CONV_TIME_MS));

    
    // 3. Read 4 bytes (Temp MSB, Temp LSB, Hum MSB, Hum LSB)
    // The sensor auto-increments from reg 0x00 (Temp) to 0x01 (Hum)
    uint8_t read_buf[4];
    ret = i2c_master_receive(dev_handle, read_buf, 4, I2C_TIMEOUT_MS);

    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to read sensor data");
        return ret;
    }

    // 4. Process the data
    uint16_t raw_temp = (read_buf[0] << 8) | read_buf[1];
    uint16_t raw_hum = (read_buf[2] << 8) | read_buf[3];

    // Apply conversion formulas
    *temperature = ((float)raw_temp / 65536.0f) * 165.0f - 40.0f; // [cite: 622]
    *humidity = ((float)raw_hum / 65536.0f) * 100.0f; // [cite: 631]

    return ESP_OK;
}
