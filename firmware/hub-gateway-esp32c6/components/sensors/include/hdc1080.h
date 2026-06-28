#ifndef HDC1080_DRIVER_H
#define HDC1080_DRIVER_H

#include "driver/i2c_master.h"
#include "esp_err.h"

// Register Pointers
#define HDC1080_REG_TEMP        0x00
#define HDC1080_REG_HUM         0x01
#define HDC1080_REG_CONFIG      0x02
#define HDC1080_REG_MANUF_ID    0xFE
#define HDC1080_REG_DEVICE_ID   0xFF

// Expected ID values
#define HDC1080_MANUF_ID_VAL    0x5449 // "TI"
#define HDC1080_DEVICE_ID_VAL   0x1050

// Max conversion time for 14-bit temp + 14-bit humidity = ~13ms
#define HDC1080_CONV_TIME_MS 20

/**
 * @brief Temperature measurement resolution
 */
typedef enum {
    HDC1080_TRES_14BIT = 0, // 14-bit resolution
    HDC1080_TRES_11BIT = 1  // 11-bit resolution
} hdc1080_tres_t;

/**
 * @brief Humidity measurement resolution
 */
typedef enum {
    HDC1080_HRES_14BIT = 0, // 14-bit resolution
    HDC1080_HRES_11BIT = 1, // 11-bit resolution
    HDC1080_HRES_8BIT  = 2  // 8-bit resolution
} hdc1080_hres_t;

/**
 * @brief Acquisition mode
 */
typedef enum {
    HDC1080_MODE_SEPARATE = 0, // Temperature or Humidity is acquired
    HDC1080_MODE_BOTH     = 1  // Temperature and Humidity are acquired in sequence
} hdc1080_mode_t;

/**
 * @brief HDC1080 configuration settings
 */
typedef struct {
    hdc1080_mode_t mode;
    hdc1080_tres_t temp_res;
    hdc1080_hres_t hum_res;
    bool heater;
} hdc1080_config_t;

/**
 * @brief Initialize the HDC1080 sensor
 *
 * Checks Manufacturer/Device ID and applies a default configuration.
 * Default: 14-bit resolution for both, acquisition mode = BOTH.
 *
 * @param dev_handle I2C device handle from i2c_master_bus_add_device
 * @return ESP_OK on success, ESP_FAIL on error
 */
esp_err_t hdc1080_init(i2c_master_dev_handle_t dev_handle);

/**
 * @brief Configure the HDC1080 sensor
 *
 * @param dev_handle I2C device handle
 * @param config Pointer to the configuration structure
 * @return ESP_OK on success, ESP_FAIL on error
 */
esp_err_t hdc1080_configure(i2c_master_dev_handle_t dev_handle, const hdc1080_config_t *config);

/**
 * @brief Trigger a measurement, wait, and read data
 *
 * Assumes configuration is set to read BOTH Temp and Humidity (MODE = 1).
 *
 * @param dev_handle I2C device handle
 * @param[out] temperature Pointer to store temperature in Celsius
 * @param[out] humidity Pointer to store relative humidity in %
 * @return ESP_OK on success, ESP_FAIL on error
 */
esp_err_t hdc1080_read_measurements(i2c_master_dev_handle_t dev_handle, float *temperature, float *humidity);

#endif // HDC1080_DRIVER_H