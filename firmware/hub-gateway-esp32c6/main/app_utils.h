/*
 * app_utils.h
 *
 * Description: Header for application-wide utility functions.
 */

#ifndef MAIN_APP_UTILS_H_
#define MAIN_APP_UTILS_H_

#include <stddef.h>
#include <stdbool.h>

/**
 * @brief Gets the device's factory MAC address as a 12-character hex string.
 * @param buffer The buffer to write the serial number string into.
 * @param len The length of the buffer. Must be at least 13 bytes.
 */
void app_get_serial_number(char* buffer, size_t len);

// --- SECURITY & SECRET KEY FUNCTIONS ---

/**
 * @brief Writes the Secret Key to NVS storage.
 * @param key The 32-character hex string key.
 */
void write_secret_key_to_nvs(const char* key);

/**
 * @brief Reads the Secret Key from NVS storage.
 * @param buffer Buffer to store the key.
 * @param max_len Size of the buffer.
 * @return true if key was found and loaded, false otherwise.
 */
bool get_secret_key_from_nvs(char* buffer, size_t max_len);

// --- WIFI & OWNERSHIP FUNCTIONS ---

/**
 * @brief Saves WiFi SSID, Password, and marks the device as 'Owned'.
 * @param ssid Null-terminated string containing the WiFi SSID.
 * @param pass Null-terminated string containing the WiFi Password.
 */
void app_utils_save_wifi_credentials(const char* ssid, const char* pass);

/**
 * @brief Retrieves stored WiFi credentials from NVS.
 * @param ssid Buffer to store SSID (should be at least 33 bytes).
 * @param pass Buffer to store Password (should be at least 65 bytes).
 * @return true if both SSID and Password were found, false otherwise.
 */
bool app_utils_get_wifi_credentials(char* ssid, char* pass);

/**
 * @brief Checks if the device has been provisioned and has an owner.
 * @return true if the 'dev_owned' flag is set to 1 in NVS.
 */
bool app_utils_is_device_owned(void);

/**
 * @brief Erases WiFi credentials, Secret Key, and Ownership status.
 * This effectively returns the device to a "Ready to Pair" state.
 */
void app_utils_reset_to_factory(void);

/**
 * @brief Fully wipes the entire NVS flash partition (complete factory wipe).
 *
 * Unlike app_utils_reset_to_factory(), which only deletes the known
 * provisioning keys, this erases the whole NVS partition. Intended to be
 * called right before a reboot when the server deletes/de-registers the
 * device, guaranteeing it comes back up clean and unprovisioned.
 */
void app_utils_full_factory_erase(void);

#endif /* MAIN_APP_UTILS_H_ */