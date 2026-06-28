/*
 * ble.h
 */
#ifndef MAIN_BLE_H_
#define MAIN_BLE_H_

#include <stdbool.h>
#include <stdint.h>

// Initialize BLE (GAP, GATTS for Server, GATTC for Client)
void ble_app_init(void);

// Pass the loaded Secret Key from main.c to the BLE module
void ble_set_secret_key(const char* key);

void ble_connect_and_send(uint8_t *mac_addr, bool is_pairing, uint8_t *data);

// Forget a relay: remove it from the hub's NVS whitelist and (best-effort)
// connect over BLE to switch it OFF. Called when a relay is deleted server-side.
void ble_forget_relay(uint8_t *mac_addr);

#endif /* MAIN_BLE_H_ */