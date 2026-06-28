#include "i2c_peripherals.h"

// Define the global handles declared in the header
i2c_master_bus_handle_t bus_handle;
i2c_master_dev_handle_t bme688_handle;
i2c_master_dev_handle_t hdc1080_handle;

esp_err_t i2c_master_init(void)
{
    // 1. Initialize the Master Bus
    i2c_master_bus_config_t i2c_mst_config = {
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .i2c_port = I2C_MASTER_NUM,
        .scl_io_num = I2C_MASTER_SCL_IO,
        .sda_io_num = I2C_MASTER_SDA_IO,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true, 
    };

    esp_err_t err = i2c_new_master_bus(&i2c_mst_config, &bus_handle);
    if (err != ESP_OK) {
        ESP_LOGE("I2C_INIT", "Failed to initialize I2C bus: %s", esp_err_to_name(err));
        return err;
    }

    // 2. Configure the BME688 Device (Address 0x77)
    i2c_device_config_t bme688_cfg = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7,
        .device_address = BME688_SLAVE_ADDR_HIGH, 
        .scl_speed_hz = I2C_MASTER_FREQ_HZ,
    };

    // 3. Configure the HDC1080 Device (Address 0x40)
    i2c_device_config_t hdc1080_cfg = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7,
        .device_address = 0x40, 
        .scl_speed_hz = I2C_MASTER_FREQ_HZ,
    };

    // 4. Attach devices to the bus
    err = i2c_master_bus_add_device(bus_handle, &bme688_cfg, &bme688_handle);
    if (err != ESP_OK) {
        ESP_LOGE("I2C_INIT", "Failed to add BME688 to bus.");
        return err;
    }

    err = i2c_master_bus_add_device(bus_handle, &hdc1080_cfg, &hdc1080_handle);
    if (err != ESP_OK) {
        ESP_LOGE("I2C_INIT", "Failed to add HDC1080 to bus.");
        return err;
    }
    
    ESP_LOGI("I2C_INIT", "✅ I2C Bus and Sensor Handles Initialized Successfully.");
    return ESP_OK;
}