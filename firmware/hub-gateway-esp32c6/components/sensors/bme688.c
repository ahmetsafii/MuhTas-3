#include "i2c_peripherals.h"

// Global calibration data instance
bme688_calib_data_t bme_calib;

// --- Helper Functions for I2C ---
static esp_err_t bme688_write_reg(uint8_t reg, uint8_t data) {
    uint8_t write_buf[2] = {reg, data};
    // Changed -1 to 1000 (1 second timeout)
    return i2c_master_transmit(bme688_handle, write_buf, 2, 1000);
}

static esp_err_t bme688_read_regs(uint8_t reg, uint8_t *data, size_t len) {
    // Changed -1 to 1000 (1 second timeout)
    return i2c_master_transmit_receive(bme688_handle, &reg, 1, data, len, 1000);
}

// --- Calibration Extraction ---
static esp_err_t bme688_get_calibration_data(void) {
    uint8_t calib1[25]; // 0x8A to 0xA0
    uint8_t calib2[16]; // 0xE1 to 0xF0
    uint8_t res_heat[3]; // 0x00 to 0x02

    esp_err_t err;
    err = bme688_read_regs(0x8A, calib1, 25);
    if (err != ESP_OK) return err;
    
    err = bme688_read_regs(0xE1, calib2, 16);
    if (err != ESP_OK) return err;

    err = bme688_read_regs(0x00, res_heat, 3);
    if (err != ESP_OK) return err;

    // Parse Temperature Calibration
    bme_calib.par_t1 = (uint16_t)(calib2[9] << 8 | calib2[8]); 
    bme_calib.par_t2 = (int16_t)(calib1[1] << 8 | calib1[0]);  
    bme_calib.par_t3 = (int8_t)calib1[2];                      

    // Parse Pressure Calibration
    bme_calib.par_p1 = (uint16_t)(calib1[5] << 8 | calib1[4]); 
    bme_calib.par_p2 = (int16_t)(calib1[7] << 8 | calib1[6]);  
    bme_calib.par_p3 = (int8_t)calib1[8];
    bme_calib.par_p4 = (int16_t)(calib1[11] << 8 | calib1[10]);
    bme_calib.par_p5 = (int16_t)(calib1[13] << 8 | calib1[12]);
    bme_calib.par_p6 = (int8_t)calib1[15];
    bme_calib.par_p7 = (int8_t)calib1[14];
    bme_calib.par_p8 = (int16_t)(calib1[19] << 8 | calib1[18]);
    bme_calib.par_p9 = (int16_t)(calib1[21] << 8 | calib1[20]);
    bme_calib.par_p10 = (uint8_t)calib1[22];

    // Parse Humidity Calibration
    bme_calib.par_h1 = (uint16_t)((calib2[2] << 4) | (calib2[1] & 0x0F));
    bme_calib.par_h2 = (uint16_t)((calib2[0] << 4) | (calib2[1] >> 4));
    bme_calib.par_h3 = (int8_t)calib2[3];
    bme_calib.par_h4 = (int8_t)calib2[4];
    bme_calib.par_h5 = (int8_t)calib2[5];
    bme_calib.par_h6 = (uint8_t)calib2[6];
    bme_calib.par_h7 = (int8_t)calib2[7];

    // Parse Gas Calibration
    bme_calib.par_g1 = (int8_t)calib2[12];
    bme_calib.par_g2 = (int16_t)(calib2[11] << 8 | calib2[10]);
    bme_calib.par_g3 = (int8_t)calib2[13];
    bme_calib.res_heat_range = (res_heat[2] & 0x30) >> 4;
    bme_calib.res_heat_val = (int8_t)res_heat[0];

    return ESP_OK;
}

uint8_t bme688_calc_res_heat(uint16_t target_temp, float amb_temp) {
    float var1 = ((float)bme_calib.par_g1 / 16.0f) + 49.0f;
    float var2 = (((float)bme_calib.par_g2 / 32768.0f) * 0.0005f) + 0.00235f;
    float var3 = (float)bme_calib.par_g3 / 1024.0f;
    float var4 = var1 * (1.0f + (var2 * target_temp));
    float var5 = var4 + (var3 * amb_temp);
    return (uint8_t)(3.4f * ((var5 * (4.0f / (4.0f + (float)bme_calib.res_heat_range)) * (1.0f / (1.0f + ((float)bme_calib.res_heat_val * 0.002f)))) - 25.0f));
}

static uint8_t calc_gas_wait(uint16_t duration_ms) {
    uint8_t factor = 0;
    while (duration_ms > 0x3F) {
        duration_ms /= 4;
        factor++;
    }
    return (uint8_t)(duration_ms + (factor * 64));
}

// --- Initialization ---
esp_err_t bme688_init(void) {
    uint8_t chip_id = 0;
    esp_err_t err = bme688_read_regs(BME688_CHIP_ID_REG, &chip_id, 1);
    if (err != ESP_OK || chip_id != 0x61) {
        ESP_LOGE("BME688", "Failed to identify BME688 (ID: 0x%02x)", chip_id);
        return ESP_FAIL;
    }
    bme688_write_reg(BME688_SOFT_RESET_REG, 0xB6);
    vTaskDelay(pdMS_TO_TICKS(10)); 
    return bme688_get_calibration_data();
}

// --- Mode Selection ---
esp_err_t bme688_set_sleep_mode(void) {
    return bme688_write_reg(BME688_CTRL_MEAS_REG, BME688_SLEEP_MODE);
}

esp_err_t bme688_set_forced_mode(uint16_t target_heater_temp, uint16_t heater_duration_ms) {
    esp_err_t err = ESP_OK;
    err |= bme688_write_reg(BME688_CTRL_HUM_REG, 0x01); 
    uint8_t ctrl_meas = (0x02 << 5) | (0x05 << 2); 
    err |= bme688_write_reg(BME688_CTRL_MEAS_REG, ctrl_meas);
    err |= bme688_write_reg(BME688_CONFIG_REG, 0x02 << 2);
    err |= bme688_write_reg(BME688_CTRL_GAS_1_REG, 0x20); 
    err |= bme688_write_reg(BME688_GAS_WAIT_0_REG, calc_gas_wait(heater_duration_ms));
    err |= bme688_write_reg(BME688_RES_HEAT_0_REG, bme688_calc_res_heat(target_heater_temp, 25.0f));
    err |= bme688_write_reg(BME688_CTRL_MEAS_REG, ctrl_meas | BME688_FORCED_MODE);
    return err;
}

esp_err_t bme688_set_parallel_mode(uint16_t *heater_temps, uint16_t *durations_ms, uint8_t profile_len) {
    if (profile_len > 10) profile_len = 10;
    esp_err_t err = ESP_OK;
    err |= bme688_write_reg(BME688_CTRL_HUM_REG, 0x01);
    for (int i = 0; i < profile_len; i++) {
        err |= bme688_write_reg(BME688_RES_HEAT_0_REG + i, bme688_calc_res_heat(heater_temps[i], 25.0f));
        err |= bme688_write_reg(BME688_GAS_WAIT_0_REG + i, calc_gas_wait(durations_ms[i]));
    }
    err |= bme688_write_reg(BME688_GAS_WAIT_SHARED, 0x00);
    err |= bme688_write_reg(BME688_CTRL_GAS_1_REG, (0x20 | (profile_len - 1)));
    uint8_t ctrl_meas = (0x02 << 5) | (0x05 << 2) | BME688_PARALLEL_MODE;
    err |= bme688_write_reg(BME688_CTRL_MEAS_REG, ctrl_meas);
    return err;
}

// --- BSEC Wrapper Implementations ---
int8_t bme68x_i2c_read(uint8_t reg_addr, uint8_t *reg_data, uint32_t len, void *intf_ptr) {
    return (bme688_read_regs(reg_addr, reg_data, len) == ESP_OK) ? 0 : -1;
}

int8_t bme68x_i2c_write(uint8_t reg_addr, const uint8_t *reg_data, uint32_t len, void *intf_ptr) {
    uint8_t buffer[len + 1];
    buffer[0] = reg_addr;
    memcpy(&buffer[1], reg_data, len);
    // Changed -1 to 1000 (1 second timeout)
    return (i2c_master_transmit(bme688_handle, buffer, len + 1, 1000) == ESP_OK) ? 0 : -1;
}

void bme68x_delay_us(uint32_t period, void *intf_ptr) {
    vTaskDelay(pdMS_TO_TICKS(period / 1000));
}

// --- Read and Compensate Data ---
esp_err_t bme688_read_data(bme688_data_t *out_data) {
    uint8_t raw_data[17];
    esp_err_t err = bme688_read_regs(0x1D, raw_data, 17); 
    if (err != ESP_OK) return err;

    out_data->new_data = (raw_data[0] & 0x80) != 0;
    if (!out_data->new_data) return ESP_OK;

    out_data->gas_valid = (raw_data[16] & 0x20) != 0;
    out_data->heat_stab = (raw_data[16] & 0x10) != 0;

    uint32_t press_adc = ((uint32_t)raw_data[2] << 12) | ((uint32_t)raw_data[3] << 4) | (raw_data[4] >> 4);
    uint32_t temp_adc  = ((uint32_t)raw_data[5] << 12) | ((uint32_t)raw_data[6] << 4) | (raw_data[7] >> 4);
    uint16_t hum_adc   = ((uint16_t)raw_data[8] << 8) | raw_data[9];
    uint16_t gas_adc   = ((uint16_t)raw_data[14] << 2) | (raw_data[15] >> 6);
    uint8_t gas_range  = raw_data[16] & 0x0F;

    double var1, var2, var3, var4, t_fine;
    
    // Temperature
    var1 = (((double)temp_adc / 16384.0) - ((double)bme_calib.par_t1 / 1024.0)) * (double)bme_calib.par_t2;
    var2 = ((((double)temp_adc / 131072.0) - ((double)bme_calib.par_t1 / 8192.0)) * (((double)temp_adc / 131072.0) - ((double)bme_calib.par_t1 / 8192.0))) * ((double)bme_calib.par_t3 * 16.0);
    t_fine = var1 + var2;
    out_data->temperature = t_fine / 5120.0;

    // Pressure
    var1 = ((double)t_fine / 2.0) - 64000.0;
    var2 = var1 * var1 * ((double)bme_calib.par_p6 / 131072.0);
    var2 = var2 + (var1 * (double)bme_calib.par_p5 * 2.0);
    var2 = (var2 / 4.0) + ((double)bme_calib.par_p4 * 65536.0);
    var1 = ((((double)bme_calib.par_p3 * var1 * var1) / 16384.0) + ((double)bme_calib.par_p2 * var1)) / 524288.0;
    var1 = (1.0 + (var1 / 32768.0)) * (double)bme_calib.par_p1;
    double press_comp = 1048576.0 - (double)press_adc;
    if (var1 != 0.0) {
        press_comp = ((press_comp - (var2 / 4096.0)) * 6250.0) / var1;
        var1 = ((double)bme_calib.par_p9 * press_comp * press_comp) / 2147483648.0;
        var2 = press_comp * ((double)bme_calib.par_p8 / 32768.0);
        var3 = (press_comp / 256.0) * (press_comp / 256.0) * (press_comp / 256.0) * (bme_calib.par_p10 / 131072.0);
        press_comp = press_comp + (var1 + var2 + var3 + ((double)bme_calib.par_p7 * 128.0)) / 16.0;
    }
    out_data->pressure = press_comp;

    // Humidity
    var1 = hum_adc - (((double)bme_calib.par_h1 * 16.0) + (((double)bme_calib.par_h3 / 2.0) * out_data->temperature));
    var2 = var1 * (((double)bme_calib.par_h2 / 262144.0) * (1.0 + (((double)bme_calib.par_h4 / 16384.0) * out_data->temperature) + (((double)bme_calib.par_h5 / 1048576.0) * out_data->temperature * out_data->temperature)));
    out_data->humidity = var2 + (((double)bme_calib.par_h6 / 16384.0 + 
                        ((double)bme_calib.par_h7 / 2097152.0 * out_data->temperature)) * var2 * var2);

    // Gas Resistance
    uint32_t var1_g = 262144 >> gas_range;
    int32_t var2_g = (int32_t)gas_adc - 512;
    var2_g *= 3;
    var2_g = 4096 + var2_g;
    out_data->gas_resistance = (var2_g != 0) ? (1000000.0f * (float)var1_g / (float)var2_g) : 0.0f;

    return ESP_OK;
}