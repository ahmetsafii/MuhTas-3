#ifndef M90E26_H
#define M90E26_H

#include <stdint.h>
#include <stdbool.h>
#include "driver/uart.h"

// --- SYSTEM & STATUS REGISTERS ---
#define M90E26_SOFT_RESET     0x00
#define M90E26_SYS_STATUS     0x01
#define M90E26_FUNC_EN        0x02

// --- METERING CALIBRATION REGISTERS ---
#define M90E26_CAL_START      0x20
#define M90E26_PLCONSTH       0x21
#define M90E26_PLCONSTL       0x22
#define M90E26_LGAIN          0x23
#define M90E26_LPHI           0x24
#define M90E26_NGAIN          0x25
#define M90E26_NPHI           0x26
#define M90E26_PSTART_TH      0x27
#define M90E26_PNOL_TH        0x28
#define M90E26_QSTART_TH      0x29
#define M90E26_QNOL_TH        0x2A
#define M90E26_MMODE          0x2B
#define M90E26_CS1            0x2C

// --- MEASUREMENT CALIBRATION REGISTERS ---
#define M90E26_ADJ_START      0x30
#define M90E26_UGAIN          0x31
#define M90E26_IGAINL         0x32
#define M90E26_IGAINN         0x33
#define M90E26_UOFFSET        0x34
#define M90E26_IOFFSETL       0x35
#define M90E26_IOFFSETN       0x36
#define M90E26_POFFSETL       0x37
#define M90E26_QOFFSETL       0x38
#define M90E26_POFFSETN       0x39
#define M90E26_QOFFSETN       0x3A
#define M90E26_CS2            0x3B

// --- DATA REGISTERS (READ ONLY) ---
#define M90E26_APENERGY       0x40
#define M90E26_IRMS           0x48
#define M90E26_URMS           0x49
#define M90E26_PMEAN          0x4A
#define M90E26_QMEAN          0x4B
#define M90E26_FREQ           0x4C
#define M90E26_POWERF         0x4D
#define M90E26_PANGLE         0x4E

// --- LIBRARY FUNCTIONS ---

/**
 * @brief Initializes the M90E26 and locks in the calibration values.
 * @param uart_num The ESP32 UART port connected to the IC
 * @return true if initialization and checksums pass, false otherwise.
 */
bool m90e26_init(uart_port_t uart_num);

/**
 * @brief Low level register read/write
 */
uint16_t m90e26_read_reg(uint8_t reg_addr);
bool m90e26_write_reg(uint8_t reg_addr, uint16_t data);

/**
 * @brief High-level data getters
 */
float m90e26_get_voltage(void);       // Returns Volts (e.g., 220.5 V)
float m90e26_get_current(void);       // Returns Amps (e.g., 2.345 A)
float m90e26_get_active_power(void);  // Returns Watts (e.g., 35.5 W)
float m90e26_get_frequency(void);     // Returns Hz (e.g., 50.01 Hz)
float m90e26_get_power_factor(void);  // Returns PF (e.g., 0.98)

#endif // M90E26_H