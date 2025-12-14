#ifndef BLE_H_
#define BLE_H_

#include <stdint.h>
#include <stdbool.h>

// --- Definitions for the Relay Server ---
// We match these to the server's definitions
#define TARGET_RELAY_SERVER_NAME    "ESP_RELAY_SERVER"
#define RELAY_SERVICE_UUID          0x1234  // GATTS_SERVICE_UUID_TEST_A
#define RELAY_CHAR_UUID             0x5678  // GATTS_CHAR_UUID_COMMAND
#define RELAY_AUTH_CHAR_UUID        0x5679  // GATTS_CHAR_UUID_AUTH
// Company ID for your Zephyr beacon (from your previous code)
#define ZEPHYR_COMPANY_ID 0xFFFF 
// The exact PDU size of your beacon's manufacturer data
#define ZEPHYR_PDU_SIZE 27
/**
 * @brief Initializes the entire BLE client stack.
 */
void ble_client_init(void);

#endif // BLE_H_
