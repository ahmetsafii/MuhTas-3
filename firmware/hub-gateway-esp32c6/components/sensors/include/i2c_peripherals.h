#ifndef I2C_PERIPHERALS_H
#define I2C_PERIPHERALS_H

#include "esp_err.h"
#include <stdio.h>
#include <stdint.h>
#include "esp_log.h"
#include "driver/i2c_master.h"
#include "string.h"
#include <stdbool.h> 
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

// --- I2C PINS (Matched to your main.c) ---
#define I2C_MASTER_SCL_IO           21  
#define I2C_MASTER_SDA_IO           20   
#define I2C_MASTER_NUM              I2C_NUM_0
#define I2C_MASTER_FREQ_HZ          100000  

// --- I2C Master Initialization ---
esp_err_t i2c_master_init(void);

// --- Global Device Handles ---
// By making these 'extern', main.c can use them to initialize the sensors
extern i2c_master_bus_handle_t bus_handle;
extern i2c_master_dev_handle_t bme688_handle;
extern i2c_master_dev_handle_t hdc1080_handle;

/*****************************************************************************************/
/* bme688 related                                                                        */
/*****************************************************************************************/
#define BME688_SLAVE_ADDR_LOW     0x76 
#define BME688_SLAVE_ADDR_HIGH    0x77 

// --- Chip ID & Reset ---
#define BME688_CHIP_ID_REG        0xD0 
#define BME688_VARIANT_ID_REG     0xF0 
#define BME688_SOFT_RESET_REG     0xE0 

// --- Control & Configuration Registers ---
#define BME688_STATUS_REG         0x73 
#define BME688_CTRL_MEAS_REG      0x74 
#define BME688_CTRL_HUM_REG       0x72 
#define BME688_CONFIG_REG         0x75 
#define BME688_CTRL_GAS_1_REG     0x71 
#define BME688_CTRL_GAS_0_REG     0x70 

// --- Gas Heater Control Registers ---
#define BME688_GAS_WAIT_SHARED    0x6E 
#define BME688_GAS_WAIT_0_REG     0x64 
#define BME688_RES_HEAT_0_REG     0x5A 
#define BME688_IDAC_HEAT_0_REG    0x50 

// --- Mode Bitmasks ---
#define BME688_SLEEP_MODE         0x00
#define BME688_FORCED_MODE        0x01
#define BME688_PARALLEL_MODE      0x02

// --- Calibration Parameter Data Structure ---
typedef struct {
    uint16_t par_t1; int16_t par_t2; int8_t par_t3;
    uint16_t par_p1; int16_t par_p2; int8_t par_p3; int16_t par_p4; int16_t par_p5;
    int8_t par_p6; int8_t par_p7; int16_t par_p8; int16_t par_p9; uint8_t par_p10;
    uint16_t par_h1; uint16_t par_h2; int8_t par_h3; int8_t par_h4; int8_t par_h5;
    uint8_t par_h6; int8_t par_h7;
    int8_t par_g1; int16_t par_g2; int8_t par_g3;
    uint8_t res_heat_range; int8_t res_heat_val;
} bme688_calib_data_t;

// --- Sensor Output Data Structure ---
typedef struct {
    float temperature;      
    float pressure;         
    float humidity;         
    float gas_resistance;   
    bool new_data;          
    bool gas_valid;         
    bool heat_stab;         
} bme688_data_t;

// --- BME688 Function Prototypes ---
esp_err_t bme688_init(void);
esp_err_t bme688_set_sleep_mode(void);
esp_err_t bme688_set_forced_mode(uint16_t target_heater_temp, uint16_t heater_duration_ms);
esp_err_t bme688_set_parallel_mode(uint16_t *heater_temps, uint16_t *durations_ms, uint8_t profile_len);
esp_err_t bme688_read_data(bme688_data_t *data);
uint8_t bme688_calc_res_heat(uint16_t target_temp, float amb_temp);

// --- BSEC Library Interface Wrappers ---
int8_t bme68x_i2c_read(uint8_t reg_addr, uint8_t *reg_data, uint32_t len, void *intf_ptr);
int8_t bme68x_i2c_write(uint8_t reg_addr, const uint8_t *reg_data, uint32_t len, void *intf_ptr);
void bme68x_delay_us(uint32_t period, void *intf_ptr);

#endif