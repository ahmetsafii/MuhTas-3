#include "m90e26.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"

static const char *TAG = "M90E26";
static uart_port_t m90e26_uart_port;

// Helper to calculate CS1 and CS2 checksums based on Atmel Datasheet logic
static uint16_t m90e26_calc_checksum(uint16_t *regs, uint8_t count) {
    uint16_t h_sum = 0, l_sum = 0;
    uint8_t h_xor = 0;
    
    for(int i = 0; i < count; i++) {
        uint8_t h = (regs[i] >> 8) & 0xFF;
        uint8_t l = regs[i] & 0xFF;
        h_sum += h;
        l_sum += l;
        h_xor ^= h;
        h_xor ^= l;
    }
    return (h_xor << 8) | ((h_sum + l_sum) % 256);
}

bool m90e26_write_reg(uint8_t reg_addr, uint16_t data) {
    uint8_t tx_buf[5];
    tx_buf[0] = 0xFE;                             
    tx_buf[1] = 0x00 | (reg_addr & 0x7F);         
    tx_buf[2] = (data >> 8) & 0xFF;               
    tx_buf[3] = data & 0xFF;                      
    tx_buf[4] = (tx_buf[1] + tx_buf[2] + tx_buf[3]) & 0xFF; 

    uart_write_bytes(m90e26_uart_port, (const char*)tx_buf, 5);

    uint8_t rx_buf[1];
    int len = uart_read_bytes(m90e26_uart_port, rx_buf, 1, pdMS_TO_TICKS(50)); 
    
    if (len == 1 && rx_buf[0] == tx_buf[4]) {
        return true;
    }
    ESP_LOGE(TAG, "Write Checksum Err on Reg 0x%02X", reg_addr);
    return false;
}

uint16_t m90e26_read_reg(uint8_t reg_addr) {
    uint8_t tx_buf[3];
    tx_buf[0] = 0xFE;                             
    tx_buf[1] = 0x80 | (reg_addr & 0x7F);         
    tx_buf[2] = tx_buf[1];                        

    uart_write_bytes(m90e26_uart_port, (const char*)tx_buf, 3);

    uint8_t rx_buf[3];
    int len = uart_read_bytes(m90e26_uart_port, rx_buf, 3, pdMS_TO_TICKS(50)); 
    
    if (len == 3) {
        uint16_t data = (rx_buf[0] << 8) | rx_buf[1];
        uint8_t expected_chksum = (rx_buf[0] + rx_buf[1]) & 0xFF; 
        
        if (rx_buf[2] == expected_chksum) {
            return data;
        }
        ESP_LOGE(TAG, "Read Checksum Err on Reg 0x%02X", reg_addr);
    }
    return 0xFFFF; // Indicates Error
}

bool m90e26_init(uart_port_t uart_num) {
    m90e26_uart_port = uart_num;
    ESP_LOGI(TAG, "Starting M90E26 Initialization...");

    // 1. Soft Reset
    m90e26_write_reg(M90E26_SOFT_RESET, 0x789A);
    vTaskDelay(pdMS_TO_TICKS(100)); // Allow DSP to reboot

    // ==========================================
    // STEP 1: METERING CALIBRATION (GROUP B)
    // ==========================================
    m90e26_write_reg(M90E26_CAL_START, 0x5678); // Unlock Calibration

    // These are default parameters from the datasheet.
    // We will update these later during the physical calibration phase!
    uint16_t metering_params[11] = {
        0x0015, // 0x21: PLconstH
        0xD174, // 0x22: PLconstL
        0x0000, // 0x23: Lgain
        0x0000, // 0x24: Lphi
        0x0000, // 0x25: Ngain
        0x0000, // 0x26: Nphi
        0x08BD, // 0x27: PStartTh
        0x0000, // 0x28: PNolTh
        0x0AEC, // 0x29: QStartTh
        0x0000, // 0x2A: QNolTh
        0x9422  // 0x2B: MMode
    };

    // Write parameters to chip
    for(int i = 0; i < 11; i++) {
        m90e26_write_reg(M90E26_PLCONSTH + i, metering_params[i]);
    }

    // Calculate and write CS1
    uint16_t cs1 = m90e26_calc_checksum(metering_params, 11);
    m90e26_write_reg(M90E26_CS1, cs1);
    m90e26_write_reg(M90E26_CAL_START, 0x8765); // Lock Calibration

    // ==========================================
    // STEP 2: MEASUREMENT CALIBRATION (GROUP C)
    // ==========================================
    m90e26_write_reg(M90E26_ADJ_START, 0x5678); // Unlock Adjustments

    // Default measurement parameters.
    uint16_t measure_params[10] = {
        0x6720, // 0x31: Ugain
        0x7A13, // 0x32: IgainL
        0x7530, // 0x33: IgainN
        0x0000, // 0x34: Uoffset
        0x0000, // 0x35: IoffsetL
        0x0000, // 0x36: IoffsetN
        0x0000, // 0x37: PoffsetL
        0x0000, // 0x38: QoffsetL
        0x0000, // 0x39: PoffsetN
        0x0000  // 0x3A: QoffsetN
    };

    // Write parameters to chip
    for(int i = 0; i < 10; i++) {
        m90e26_write_reg(M90E26_UGAIN + i, measure_params[i]);
    }

    // Calculate and write CS2
    uint16_t cs2 = m90e26_calc_checksum(measure_params, 10);
    m90e26_write_reg(M90E26_CS2, cs2);
    m90e26_write_reg(M90E26_ADJ_START, 0x8765); // Lock Adjustments
    
    vTaskDelay(pdMS_TO_TICKS(50));

    // ==========================================
    // STEP 3: VERIFY DIAGNOSIS
    // ==========================================
    uint16_t sys_status = m90e26_read_reg(M90E26_SYS_STATUS);
    if ((sys_status & 0xF000) == 0) { // Check if CalErr and AdjErr bits (15:12) are 0
        ESP_LOGI(TAG, "M90E26 Initialized Successfully! Status: 0x%04X", sys_status);
        return true;
    } else {
        ESP_LOGE(TAG, "Initialization FAILED. Checksum Error. Status: 0x%04X", sys_status);
        return false;
    }
}

// --- HIGH LEVEL GETTERS ---

float m90e26_get_voltage(void) {
    uint16_t raw = m90e26_read_reg(M90E26_URMS);
    if (raw == 0xFFFF) return 0.0f;
    return (float)raw / 100.0f; // Format: XXX.XX V
}

float m90e26_get_current(void) {
    uint16_t raw = m90e26_read_reg(M90E26_IRMS);
    if (raw == 0xFFFF) return 0.0f;
    return (float)raw / 1000.0f; // Format: XX.XXX A
}

float m90e26_get_active_power(void) {
    int16_t raw = (int16_t)m90e26_read_reg(M90E26_PMEAN);
    if ((uint16_t)raw == 0xFFFF) return 0.0f;
    // Format: XX.XXX kW, so multiplying by 1000 gives Watts
    return (float)raw; // 1 LSB = 1 Watt
}

float m90e26_get_frequency(void) {
    uint16_t raw = m90e26_read_reg(M90E26_FREQ);
    if (raw == 0xFFFF) return 0.0f;
    return (float)raw / 100.0f; // Format: XX.XX Hz
}

float m90e26_get_power_factor(void) {
    int16_t raw = (int16_t)m90e26_read_reg(M90E26_POWERF);
    if ((uint16_t)raw == 0xFFFF) return 0.0f;
    return (float)raw / 1000.0f; // Format: X.XXX
}