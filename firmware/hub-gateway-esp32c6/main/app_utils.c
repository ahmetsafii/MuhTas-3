/*
 * app_utils.c
 *
 * Description: Implementation of application-wide utility functions.
 */

#include "app_utils.h"
#include "esp_system.h"
#include "esp_log.h"
#include "esp_mac.h"
#include "nvs_flash.h" // Required for storage
#include "nvs.h"       // Required for storage
#include <stdio.h>
#include <string.h>

static const char* TAG = "APP_UTILS";

// --- ANSI Color Definitions ---
#define LOG_COLOR_GREEN   "\033[1;32m"
#define LOG_COLOR_RESET   "\033[0m"

void app_get_serial_number(char* buffer, size_t len)
{
    if (len < 13) {
        ESP_LOGE(TAG, "Buffer too small for serial number. Requires 13 bytes.");
        return;
    }

    uint8_t mac[6];
    
    // Get base MAC address from eFuse
    esp_err_t ret = esp_efuse_mac_get_default(mac);
    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to get base MAC address (%s)", esp_err_to_name(ret));
        strncpy(buffer, "UNKNOWN_SERIAL", len);
        return;
    }

    // Format the MAC address as a 12-character hex string
    snprintf(buffer, len, "%02X%02X%02X%02X%02X%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);

    // Log with Color so it stands out in the terminal
    ESP_LOGI(TAG, "Generated Serial: %s%s%s", LOG_COLOR_GREEN, buffer, LOG_COLOR_RESET);
}

// --- NEW SECURITY FUNCTIONS ---

void write_secret_key_to_nvs(const char* key)
{
    nvs_handle_t my_handle;
    esp_err_t err;

    // Open NVS namespace "storage"
    err = nvs_open("storage", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Error (%s) opening NVS handle!", esp_err_to_name(err));
        return;
    }

    // Write the Key
    err = nvs_set_str(my_handle, "secret_key", key);
    if (err == ESP_OK) {
        err = nvs_commit(my_handle); // Commit writes to physical flash
        if (err == ESP_OK) {
            ESP_LOGI(TAG, "%sSecret Key successfully saved to NVS!%s", LOG_COLOR_GREEN, LOG_COLOR_RESET);
        }
    } else {
        ESP_LOGE(TAG, "Failed to write key!");
    }

    // Close
    nvs_close(my_handle);
}

bool get_secret_key_from_nvs(char* buffer, size_t max_len)
{
    nvs_handle_t my_handle;
    esp_err_t err;

    // Open in READ ONLY mode
    err = nvs_open("storage", NVS_READONLY, &my_handle);
    if (err != ESP_OK) return false;

    size_t required_size = 0;
    // Check size required
    err = nvs_get_str(my_handle, "secret_key", NULL, &required_size);
    
    if (err == ESP_OK && required_size <= max_len) {
        // Actually read the value
        nvs_get_str(my_handle, "secret_key", buffer, &required_size);
        nvs_close(my_handle);
        return true;
    }

    nvs_close(my_handle);
    return false;
}


// --- WIFI & OWNERSHIP FUNCTIONS ---

void app_utils_save_wifi_credentials(const char* ssid, const char* pass)
{
    if (ssid == NULL || pass == NULL) return;

    nvs_handle_t handle;
    esp_err_t err = nvs_open("storage", NVS_READWRITE, &handle);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Failed to open NVS for writing!");
        return;
    }

    // Explicitly write the strings to NVS. 
    // nvs_set_str handles the internal length and null termination.
    err = nvs_set_str(handle, "wifi_ssid", ssid);
    if (err != ESP_OK) ESP_LOGE(TAG, "Error saving SSID: %s", esp_err_to_name(err));

    err = nvs_set_str(handle, "wifi_pass", pass);
    if (err != ESP_OK) ESP_LOGE(TAG, "Error saving PASS: %s", esp_err_to_name(err));
    
    // Set Owned status to true
    nvs_set_u8(handle, "dev_owned", 1);

    err = nvs_commit(handle);
    if (err == ESP_OK) {
        ESP_LOGI(TAG, "--- CREDENTIALS STORED ---");
        ESP_LOGI(TAG, "SSID: %s", ssid);
        // We log password only for your current debugging
        ESP_LOGI(TAG, "PASS: %s", pass); 
    }
    
    nvs_close(handle);
}

bool app_utils_get_wifi_credentials(char* ssid, char* pass)
{
    nvs_handle_t handle;
    esp_err_t err = nvs_open("storage", NVS_READONLY, &handle);
    if (err != ESP_OK) return false;

    size_t ssid_len = 33;
    size_t pass_len = 65;

    esp_err_t err_s = nvs_get_str(handle, "wifi_ssid", ssid, &ssid_len);
    esp_err_t err_p = nvs_get_str(handle, "wifi_pass", pass, &pass_len);

    nvs_close(handle);
    return (err_s == ESP_OK && err_p == ESP_OK);
}

bool app_utils_is_device_owned(void)
{
    nvs_handle_t handle;
    uint8_t owned = 0; // Default to false
    
    if (nvs_open("storage", NVS_READONLY, &handle) == ESP_OK) {
        nvs_get_u8(handle, "dev_owned", &owned);
        nvs_close(handle);
    }
    return (owned == 1);
}

void app_utils_reset_to_factory(void)
{
    nvs_handle_t handle;
    if (nvs_open("storage", NVS_READWRITE, &handle) == ESP_OK) {
        // Erase specific keys
        nvs_erase_key(handle, "wifi_ssid");
        nvs_erase_key(handle, "wifi_pass");
        nvs_erase_key(handle, "secret_key");
        nvs_erase_key(handle, "dev_owned");
        
        nvs_commit(handle);
        nvs_close(handle);
        ESP_LOGW(TAG, "Device reset: Credentials and Ownership erased.");
    }
}

void app_utils_full_factory_erase(void)
{
    ESP_LOGW(TAG, "%s--- FULL FLASH ERASE REQUESTED ---%s", LOG_COLOR_GREEN, LOG_COLOR_RESET);

    // 1. Best-effort: delete the known provisioning keys first. This way,
    //    even if the full partition erase below somehow fails, the device
    //    is still de-provisioned (dev_owned cleared -> boots into BLE mode).
    app_utils_reset_to_factory();

    // 2. Wipe the ENTIRE NVS partition for a true clean slate. This also
    //    clears any other namespaces (sub-device pairings, counters, etc.).
    //    De-init first so there are no open handles fighting the erase.
    nvs_flash_deinit();

    esp_err_t err = nvs_flash_erase();
    if (err == ESP_OK) {
        ESP_LOGW(TAG, "%sNVS partition fully erased.%s", LOG_COLOR_GREEN, LOG_COLOR_RESET);
    } else {
        ESP_LOGE(TAG, "nvs_flash_erase failed: %s", esp_err_to_name(err));
    }
    // NOTE: NVS is now de-initialized. The caller is expected to reboot
    // immediately; app_main() re-runs nvs_flash_init() on the next boot.
}