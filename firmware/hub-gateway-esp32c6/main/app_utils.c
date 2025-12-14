/*
 * app_utils.c
 *
 * Description: Implementation of application-wide utility functions.
 */

#include "app_utils.h"
#include "esp_system.h"
#include "esp_log.h"
#include "esp_mac.h"
#include <stdio.h>
#include <string.h>

static const char* TAG = "APP_UTILS";

void app_get_serial_number(char* buffer, size_t len)
{
    if (len < 13) {
        ESP_LOGE(TAG, "Buffer too small for serial number. Requires 13 bytes.");
        return;
    }

    uint8_t mac[6];
    
    // --- THIS IS THE CORRECTION ---
    // We get the default, factory-programmed base MAC address from the eFuse.
    // This is the best source for a unique, permanent device "serial number".
    esp_err_t ret = esp_efuse_mac_get_default(mac);
    if (ret != ESP_OK) {
        ESP_LOGE(TAG, "Failed to get base MAC address from eFuse (%s)", esp_err_to_name(ret));
        // As a fallback, you could use esp_base_mac_addr_get(),
        // but esp_efuse_mac_get_default() is the most direct way.
        strncpy(buffer, "UNKNOWN_SERIAL", len);
        return;
    }
    // --- END CORRECTION ---

    // Format the MAC address as a 12-character hex string
    snprintf(buffer, len, "%02X%02X%02X%02X%02X%02X",
             mac[0], mac[1], mac[2], mac[3], mac[4], mac[5]);
}