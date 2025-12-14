/*
 * ble.c
 *
 * Created on: Nov 1, 2025
 * Author: Your Name
 * * MODIFIED to include 2-step authentication.
 */

// Core ESP-IDF and C includes
#include <stdint.h>
#include <string.h>
#include <stdbool.h>
#include <stdio.h>
#include <inttypes.h>
#include "esp_log.h"

// NVS
#include "nvs.h"
#include "nvs_flash.h"

// BLE includes
#include "esp_bt.h"
#include "esp_gap_ble_api.h"
#include "esp_gattc_api.h"
#include "esp_gatt_defs.h"
#include "esp_bt_main.h"
#include "esp_bt_device.h"
#include "esp_gatt_common_api.h"
#include "esp_bt_defs.h"
#include "esp_system.h"
#include "sdkconfig.h"

// Include our own header file
#include "ble.h"
#include "mqtt.h"

#define BLE_TAG                   "ESP_GATTC_CLIENT" // Log tag for this file
#define GATTC_PROFILE_NUM           1
#define GATTC_PROFILE_C_APP_ID      0
#define INVALID_HANDLE              0
#define MAX_BEACONS_IN_CACHE 10 // Max beacons to track at once
#define BEACON_COOLDOWN_MS 10000 // 10 seconds

#define MQTT_GLOBAL_COOLDOWN_MS 1000

static esp_bd_addr_t g_target_bda = {0};            // The MAC address of the relay we want to connect to
static uint8_t       g_auth_key_to_send[6] = {0};   // The auth key (which is also the MAC)
static uint8_t       g_state_to_set = 0x00;         // The state (0x00 or 0x01)

// Structure to hold our client profile info
struct gattc_profile_inst {
    esp_gattc_cb_t gattc_cb;
    uint16_t gattc_if;
    uint16_t app_id;
    uint16_t conn_id;
    uint16_t service_start_handle;
    uint16_t service_end_handle;
    esp_bd_addr_t remote_bda;
};

/* Declare static functions (internal to this file) */
static void esp_gattc_cb(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param);
static void gattc_profile_event_handler(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param);
static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param);
static void ble_client_authenticate(void); // <-- NEW: Declare new function
static void parse_zephyr_beacon_data(uint8_t *adv_data, uint8_t adv_len); // <-- ADD THIS LINE

// --- MODIFIED: Globals for managing connection ---
static bool relay_is_connecting = false;
static bool relay_is_connected = false;
static bool is_authenticated = false; // <-- NEW: Authentication status
static uint16_t relay_cmd_handle = INVALID_HANDLE; // <-- RENAMED: For clarity
static uint16_t relay_auth_handle = INVALID_HANDLE; // <-- NEW: Handle for auth char

// <-- NEW: Server's serial number (MAC address)
static bool          g_want_to_connect = false;     // Flag to start scanning for the MAC
static bool          g_requested_disconnect = false; // ✅ ADD THIS LINE

static int64_t g_last_mqtt_send_time = 0;

static uint8_t g_beacon_cache_serials[MAX_BEACONS_IN_CACHE][8];
static int64_t g_beacon_cache_timestamps[MAX_BEACONS_IN_CACHE];

// We no longer need the global char_elem_result
// static esp_gattc_char_elem_t *char_elem_result = NULL; 
// --- END MODIFIED GLOBALS ---


static esp_ble_scan_params_t ble_scan_params = {
    .scan_type              = BLE_SCAN_TYPE_ACTIVE,
    .own_addr_type          = BLE_ADDR_TYPE_PUBLIC,
    .scan_filter_policy     = BLE_SCAN_FILTER_ALLOW_ALL,
    .scan_interval          = 0x50,
    .scan_window            = 0x30,
    .scan_duplicate         = BLE_SCAN_DUPLICATE_DISABLE
};

/* One gatt-based profile one app_id and one gattc_if, this array will store the gattc_if returned by ESP_GATTS_REG_EVT */
static struct gattc_profile_inst gattc_profile_tab[GATTC_PROFILE_NUM] = {
    [GATTC_PROFILE_C_APP_ID] = {
        .gattc_cb = gattc_profile_event_handler,
        .gattc_if = ESP_GATT_IF_NONE,       /* Not get the gatt_if, so initial is ESP_GATT_IF_NONE */
    },
};


static void parse_zephyr_beacon_data(uint8_t *adv_data, uint8_t adv_len)
{
    uint8_t *mfg_data = NULL;
    uint8_t mfg_data_len = 0;

    mfg_data = esp_ble_resolve_adv_data_by_type(
        adv_data,
        adv_len,
        ESP_BLE_AD_MANUFACTURER_SPECIFIC_TYPE,
        &mfg_data_len);

    if (mfg_data == NULL || mfg_data_len != ZEPHYR_PDU_SIZE) {
        return; // Not our beacon packet
    }
    uint16_t company_id = (mfg_data[1] << 8) | mfg_data[0];
    if (company_id != ZEPHYR_COMPANY_ID) {
        return; // Not our company ID
    }

    // --- MODIFIED: Extract all required data ---
    // (Based on your Zephyr mfg_data structure)
    uint8_t *beacon_nonce = &mfg_data[2];     // Pointer to the 8-byte nonce
    uint8_t *beacon_ciphertext = &mfg_data[10]; // Pointer to the 16-byte ciphertext
    uint8_t motion_state = mfg_data[26];    // The 1-byte motion state
    // --- END MODIFICATION ---

    // Only process "motion detected" packets
    if (motion_state != 1) {
        return;
    }

    // --- GLOBAL THROTTLE LOGIC ---
    int64_t current_time_ms = esp_timer_get_time() / 1000;

    if (current_time_ms - g_last_mqtt_send_time > MQTT_GLOBAL_COOLDOWN_MS) 
    {
        // It's been more than 1 second since our last send.
        // We are allowed to publish this message.
        ESP_LOGW(BLE_TAG, "--- ZEPHYR BEACON (SENDING) ---");
        
        // Update the last send time to NOW
        g_last_mqtt_send_time = current_time_ms;
        
        // --- CORRECTED CALL (3 arguments) ---
        mqtt_publish_motion_event(beacon_nonce, beacon_ciphertext, motion_state);

    } 
    else 
    {
        // It's been less than 1 second. We are rate-limiting.
        // We see the beacon, but we don't send the MQTT message.
        ESP_LOGI(BLE_TAG, "Throttling motion event. (Last send was < 1s ago)");
    }
    // --- END GLOBAL THROTTLE LOGIC ---
}

static void parse_sn_string_to_bytes(const char *sn_str, uint8_t *out_bytes) {
    if (strlen(sn_str) != 12) {
        ESP_LOGE(BLE_TAG, "Invalid SN string length: %s", sn_str);
        return;
    }
    for (int i = 0; i < 6; i++) {
        char hex_pair[3] = { sn_str[i*2], sn_str[i*2+1], 0 };
        out_bytes[i] = (uint8_t)strtoul(hex_pair, NULL, 16);
    }
}

// --- [NEW] This is the public function called by MQTT ---
void ble_client_set_target_relay(const char *sn_str, uint8_t state)
{
    // 1. Parse the string into byte arrays
    parse_sn_string_to_bytes(sn_str, g_target_bda);
    parse_sn_string_to_bytes(sn_str, g_auth_key_to_send);

    // 2. Store the state to set
    g_state_to_set = state;
    
    // 3. Set the flag to start the connection process
    g_want_to_connect = true;
    
    ESP_LOGI(BLE_TAG, "Target set. Scanning for MAC: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_target_bda));
    
    // 4. Ensure scanning is active
    if (relay_is_connected) {
        // If we are already connected (e.g., to the wrong relay), disconnect first.
        ESP_LOGW(BLE_TAG, "Already connected. Disconnecting to find new target.");
        g_requested_disconnect = true;
        esp_ble_gattc_close(gattc_profile_tab[GATTC_PROFILE_C_APP_ID].gattc_if, gattc_profile_tab[GATTC_PROFILE_C_APP_ID].conn_id);
    } else {
        // Start scanning
        esp_ble_gap_start_scanning(0);
    }
}

static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param)
{
    uint8_t *adv_name = NULL;
    uint8_t adv_name_len = 0;

    switch (event) {

    // (Omitted GAP events for brevity... no changes needed here)
    // ...
    case ESP_GAP_BLE_UPDATE_CONN_PARAMS_EVT:
        ESP_LOGI(BLE_TAG, "update connection params status = %d, conn_int = %d, latency = %d, timeout = %d",
                 param->update_conn_params.status,
                 param->update_conn_params.conn_int,
                 param->update_conn_params.latency,
                 param->update_conn_params.timeout);
        break;

    case ESP_GAP_BLE_SCAN_STOP_COMPLETE_EVT:
        if (param->scan_stop_cmpl.status != ESP_BT_STATUS_SUCCESS) {
            ESP_LOGE(BLE_TAG, "scan stop failed, error status = %x", param->scan_stop_cmpl.status);
            break;
        }
        ESP_LOGI(BLE_TAG, "ESP_GAP_BLE_SCAN_STOP_COMPLETE_EVT, stop scan successfully");
        break;
    
    case ESP_GAP_BLE_SCAN_PARAM_SET_COMPLETE_EVT: {
        ESP_LOGI(BLE_TAG, "ESP_GAP_BLE_SCAN_PARAM_SET_COMPLETE_EVT, set scan sparameters complete");
        // the unit of the duration is second, 0 means scan permanently
        uint32_t duration = 0;
        esp_ble_gap_start_scanning(duration);
        break;
    }
    
    case ESP_GAP_BLE_SCAN_START_COMPLETE_EVT:
        if (param->scan_start_cmpl.status != ESP_BT_STATUS_SUCCESS) {
            ESP_LOGE(BLE_TAG, "scan start failed, error status = %x", param->scan_start_cmpl.status);
            break;
        }
        ESP_LOGI(BLE_TAG, "ESP_GAP_BLE_SCAN_START_COMPLETE_EVT, scan start success");
        break;
    
    case ESP_GAP_BLE_SCAN_RESULT_EVT: {
        esp_ble_gap_cb_param_t *scan_result = (esp_ble_gap_cb_param_t *)param;
        switch (scan_result->scan_rst.search_evt) {
            case ESP_GAP_SEARCH_INQ_RES_EVT: {
                // First, always parse for beacons
                parse_zephyr_beacon_data(
                    scan_result->scan_rst.ble_adv,
                    scan_result->scan_rst.adv_data_len + scan_result->scan_rst.scan_rsp_len
                );

                // --- [MODIFIED] Connection Logic ---
                // Do we have a target set via MQTT?
                if (!g_want_to_connect || relay_is_connected || relay_is_connecting) {
                    break; // Not looking for a relay right now, or already handling one.
                }

                // Compare the MAC of the device we just found...
                // ...with the target MAC we got from MQTT.
                if (memcmp(scan_result->scan_rst.bda, g_target_bda, sizeof(esp_bd_addr_t)) == 0) 
                {
                    // This is the device we're looking for!
                    relay_is_connecting = true;
                    g_want_to_connect = false; // We found it, stop looking
                    
                    ESP_LOGE(BLE_TAG, "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                    ESP_LOGE(BLE_TAG, "Found Target RELAY Server via MAC: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(scan_result->scan_rst.bda));
                    ESP_LOGE(BLE_TAG, "Stopping scan and attempting to connect...");
                    
                    esp_ble_gap_stop_scanning();
                    
                    esp_ble_gattc_open(gattc_profile_tab[GATTC_PROFILE_C_APP_ID].gattc_if,
                                       scan_result->scan_rst.bda,
                                       scan_result->scan_rst.ble_addr_type,
                                       true);
                    ESP_LOGE(BLE_TAG, "!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!");
                }
                // --- [END MODIFIED] Connection Logic ---
                break;
            }
        case ESP_GAP_SEARCH_INQ_CMPL_EVT:
            ESP_LOGI(BLE_TAG, "ESP_GAP_SEARCH_INQ_CMPL_EVT, scan stop");
            break;
        default:
            break;
        }
        break;
    }
    // ...
    
    default:
        break;
    }
}

/**
 * @brief (This is now a public function defined in ble.h)
 * Writes a value to the relay characteristic.
 */
void ble_client_write_relay(uint8_t relay_state)
{
    if (!relay_is_connected) {
        ESP_LOGE(BLE_TAG, "Not connected. Cannot write.");
        return;
    }
    if (relay_cmd_handle == INVALID_HANDLE) {
        ESP_LOGE(BLE_TAG, "Relay characteristic handle not found. Cannot write.");
        return;
    }

    // --- NEW: SECURITY CHECK ---
    if (!is_authenticated) {
        ESP_LOGE(BLE_TAG, "Not authenticated! Cannot send command.");
        // You could optionally try to re-authenticate here
        // ble_client_authenticate(); 
        return;
    }
    // --- END SECURITY CHECK ---

    uint8_t value[1] = {relay_state};

    ESP_LOGI(BLE_TAG, "Writing 0x%02x to CMD handle 0x%04x", relay_state, relay_cmd_handle);
    
    esp_err_t status = esp_ble_gattc_write_char(
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].gattc_if,
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].conn_id,
        relay_cmd_handle, // <-- Use renamed handle
        sizeof(value),
        value,
        ESP_GATT_WRITE_TYPE_RSP, 
        ESP_GATT_AUTH_REQ_NONE
    );

    if (status != ESP_OK) {
        ESP_LOGE(BLE_TAG, "Failed to send relay command, error: %d", status);
    }
}

/**
 * @brief NEW FUNCTION
 * Writes the server's serial number to the auth characteristic.
 */
static void ble_client_authenticate(void)
{
    if (!relay_is_connected) {
        ESP_LOGE(BLE_TAG, "Not connected. Cannot authenticate.");
        return;
    }
    if (relay_auth_handle == INVALID_HANDLE) {
        ESP_LOGE(BLE_TAG, "Auth characteristic handle not found. Cannot authenticate.");
        return;
    }

    ESP_LOGW(BLE_TAG, "Authenticating to server... Writing serial to AUTH handle 0x%04x", relay_auth_handle);
    ESP_LOG_BUFFER_HEX(BLE_TAG, g_auth_key_to_send, 6); // Log the key we are sending

    esp_err_t status = esp_ble_gattc_write_char(
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].gattc_if,
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].conn_id,
        relay_auth_handle, // Use the NEW auth handle
        // --- ⬇️ [CRITICAL FIX] ⬇️ ---
        sizeof(g_auth_key_to_send),         // Use the dynamic key's size
        g_auth_key_to_send,                 // Pass the dynamic key
        // --- ⬆️ [CRITICAL FIX] ⬆️ ---
        ESP_GATT_WRITE_TYPE_RSP, 
        ESP_GATT_AUTH_REQ_NONE
    );

    if (status != ESP_OK) {
        ESP_LOGE(BLE_TAG, "Failed to send authentication, error: %d", status);
    }
}

static void gattc_profile_event_handler(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param)
{
    esp_ble_gattc_cb_param_t *p_data = (esp_ble_gattc_cb_param_t *)param;

    switch (event) {
    case ESP_GATTC_REG_EVT:
        ESP_LOGI(BLE_TAG, "REG_EVT");
        esp_err_t scan_ret = esp_ble_gap_set_scan_params(&ble_scan_params);
        if (scan_ret) {
            ESP_LOGE(BLE_TAG, "set scan params error, error code = %x", scan_ret);
        }
        break;

    case ESP_GATTC_OPEN_EVT:
        if (p_data->open.status == ESP_GATT_OK) {
            ESP_LOGI(BLE_TAG, "Connected to relay server successfully! conn_id %d", p_data->open.conn_id);
            relay_is_connected = true;
            relay_is_connecting = false;
            
            gattc_profile_tab[GATTC_PROFILE_C_APP_ID].conn_id = p_data->open.conn_id;
            memcpy(gattc_profile_tab[GATTC_PROFILE_C_APP_ID].remote_bda, p_data->open.remote_bda, sizeof(esp_bd_addr_t));

            // --- ✅ [NEW] REPORT "online" STATUS ---
            // 1. Convert the 6-byte MAC (g_target_bda) back to a 12-char string
            char sn_str[13]; 
            snprintf(sn_str, sizeof(sn_str), "%02x%02x%02x%02x%02x%02x",
                     g_target_bda[0], g_target_bda[1], g_target_bda[2],
                     g_target_bda[3], g_target_bda[4], g_target_bda[5]);
            
            // 2. Call the MQTT function to publish "online"
            mqtt_publish_connection_status(sn_str, "online");
            // --- [END NEW LOGIC] ---
            
            ESP_LOGI(BLE_TAG, "Discovering services...");
            esp_ble_gattc_search_service(gattc_if, p_data->open.conn_id, NULL);

        } else {
            ESP_LOGE(BLE_TAG, "Connection failed, status %d. Restarting scan.", p_data->open.status);
            relay_is_connected = false;
            relay_is_connecting = false;
            g_want_to_connect = true; // ✅ [FIX] We failed to connect, so keep trying
            esp_ble_gap_start_scanning(0);
        }
        break;

    case ESP_GATTC_SEARCH_RES_EVT: {
        esp_bt_uuid_t *srvc_uuid = &p_data->search_res.srvc_id.uuid;
        if (srvc_uuid->len == ESP_UUID_LEN_16 && srvc_uuid->uuid.uuid16 == RELAY_SERVICE_UUID) {
            ESP_LOGW(BLE_TAG, "Found target service! UUID: 0x%04x", srvc_uuid->uuid.uuid16);
            gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle = p_data->search_res.start_handle;
            gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_end_handle = p_data->search_res.end_handle;
        }
        break;
    }

    // --- HEAVILY MODIFIED: This logic is now much more robust ---
    case ESP_GATTC_SEARCH_CMPL_EVT: {
        if (p_data->search_cmpl.status != ESP_GATT_OK) {
            ESP_LOGE(BLE_TAG, "Service search failed, error status = %x", p_data->search_cmpl.status);
            break;
        }
        ESP_LOGI(BLE_TAG, "Service search complete.");
        
        if (gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle == 0) {
            ESP_LOGE(BLE_TAG, "Target service 0x%04x not found.", RELAY_SERVICE_UUID);
            break;
        }

        // We need to find two characteristics
        uint16_t count = 0;
        esp_gatt_status_t status = esp_ble_gattc_get_attr_count(gattc_if,
                                                                p_data->search_cmpl.conn_id,
                                                                ESP_GATT_DB_CHARACTERISTIC,
                                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle,
                                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_end_handle,
                                                                INVALID_HANDLE,
                                                                &count);
        if (status != ESP_GATT_OK) {
            ESP_LOGE(BLE_TAG, "esp_ble_gattc_get_attr_count error");
            break;
        }

        if (count == 0) {
             ESP_LOGE(BLE_TAG, "No characteristics found in service.");
             break;
        }

        esp_gattc_char_elem_t *char_elem_result = (esp_gattc_char_elem_t *)malloc(sizeof(esp_gattc_char_elem_t) * count);
        if (!char_elem_result) {
            ESP_LOGE(BLE_TAG, "gattc no mem");
            break;
        }
        
        // --- 1. Look for the COMMAND Characteristic ---
        esp_bt_uuid_t cmd_char_uuid = { .len = ESP_UUID_LEN_16, .uuid = {.uuid16 = RELAY_CHAR_UUID} };
        uint16_t cmd_count = count; // Use a temp count
        status = esp_ble_gattc_get_char_by_uuid(gattc_if,
                                                p_data->search_cmpl.conn_id,
                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle,
                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_end_handle,
                                                cmd_char_uuid,
                                                char_elem_result, // Store result here
                                                &cmd_count); // This will be 1 if found
                        
        if (status != ESP_GATT_OK) {
            ESP_LOGE(BLE_TAG, "get_char_by_uuid (CMD) error");
        } else if (cmd_count > 0) {
            ESP_LOGW(BLE_TAG, "Found CMD char! UUID: 0x%04x, handle: 0x%04x", 
                        char_elem_result[0].uuid.uuid.uuid16, 
                        char_elem_result[0].char_handle);
            relay_cmd_handle = char_elem_result[0].char_handle;
        } else {
            ESP_LOGE(BLE_TAG, "CMD characteristic 0x%04x not found.", RELAY_CHAR_UUID);
        }

        // --- 2. Look for the AUTH Characteristic ---
        esp_bt_uuid_t auth_char_uuid = { .len = ESP_UUID_LEN_16, .uuid = {.uuid16 = RELAY_AUTH_CHAR_UUID} };
        uint16_t auth_count = count; // Use a temp count
        status = esp_ble_gattc_get_char_by_uuid(gattc_if,
                                                p_data->search_cmpl.conn_id,
                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle,
                                                gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_end_handle,
                                                auth_char_uuid,
                                                char_elem_result, // Store result here
                                                &auth_count); // This will be 1 if found

        if (status != ESP_GATT_OK) {
            ESP_LOGE(BLE_TAG, "get_char_by_uuid (AUTH) error");
        } else if (auth_count > 0) {
            ESP_LOGW(BLE_TAG, "Found AUTH char! UUID: 0x%04x, handle: 0x%04x", 
                        char_elem_result[0].uuid.uuid.uuid16, 
                        char_elem_result[0].char_handle);
            relay_auth_handle = char_elem_result[0].char_handle;
        } else {
            ESP_LOGE(BLE_TAG, "AUTH characteristic 0x%04x not found.", RELAY_AUTH_CHAR_UUID);
        }

        free(char_elem_result); // Free the memory

        // --- 3. Now, Authenticate ---
        if (relay_cmd_handle != INVALID_HANDLE && relay_auth_handle != INVALID_HANDLE) {
            ESP_LOGI(BLE_TAG, "Found both characteristics. Proceeding to authenticate...");
            ble_client_authenticate();
        } else {
            ESP_LOGE(BLE_TAG, "Missing one or more handles. Cannot proceed.");
        }
        break;
    }

    // --- MODIFIED: Handle responses for *both* writes ---
    case ESP_GATTC_WRITE_CHAR_EVT:
        // Check if this was the response to our AUTH write
        if (p_data->write.handle == relay_auth_handle) {
            if (p_data->write.status == ESP_GATT_OK) {
                ESP_LOGW(BLE_TAG, "****************************");
                ESP_LOGW(BLE_TAG, "AUTHENTICATION SUCCESSFUL!");
                ESP_LOGW(BLE_TAG, "****************************");
                is_authenticated = true;

                // --- NOW we are allowed to send the command ---
                ESP_LOGI(BLE_TAG, "Sending 'ON' (0x01) command to relay...");
                ble_client_write_relay(0x01); // Send the demo command
            } else {
                // Server rejected our serial number
                ESP_LOGE(BLE_TAG, "!!! AUTHENTICATION FAILED !!! Server rejected write, status = %d", p_data->write.status);
                is_authenticated = false;
                // We could disconnect here if we want strict security
                // esp_ble_gattc_close(gattc_if, p_data->write.conn_id);
            }
        }
        // Check if this was the response to our COMMAND write
        else if (p_data->write.handle == relay_cmd_handle) {
            if (p_data->write.status == ESP_GATT_OK) {
                ESP_LOGI(BLE_TAG, "Relay command sent successfully.");
            } else {
                ESP_LOGE(BLE_TAG, "Relay command write failed, error status = %x", p_data->write.status);
            }
        }
        // Unknown handle
        else {
             if (p_data->write.status == ESP_GATT_OK) {
                ESP_LOGI(BLE_TAG, "Write characteristic successful (unknown handle).");
            } else {
                ESP_LOGE(BLE_TAG, "Write characteristic failed, error status = %x (unknown handle)", p_data->write.status);
            }
        }
        break;

    // --- MODIFIED: Reset auth state on disconnect ---
// --- MODIFIED: Reset auth state on disconnect ---
    case ESP_GATTC_DISCONNECT_EVT: { // Added braces for scope
        ESP_LOGE(BLE_TAG, "Disconnected from relay server, reason = %d", p_data->disconnect.reason);
        relay_is_connected = false;
        relay_is_connecting = false;
        is_authenticated = false;
        relay_cmd_handle = INVALID_HANDLE;
        relay_auth_handle = INVALID_HANDLE;
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].conn_id = 0;
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_start_handle = 0;
        gattc_profile_tab[GATTC_PROFILE_C_APP_ID].service_end_handle = 0;

        // --- ✅ [NEW] REPORT "offline" STATUS ---
        // 1. Convert the 6-byte MAC (g_target_bda) back to a 12-char string
        char sn_str[13]; 
        snprintf(sn_str, sizeof(sn_str), "%02x%02x%02x%02x%02x%02x",
                 g_target_bda[0], g_target_bda[1], g_target_bda[2],
                 g_target_bda[3], g_target_bda[4], g_target_bda[5]);
        
        // 2. Call the MQTT function to publish "offline"
        mqtt_publish_connection_status(sn_str, "offline");
        // --- [END NEW LOGIC] ---


        // --- ✅ [FIX] AUTO-RECONNECT LOGIC ---
        if (g_requested_disconnect) {
            // This was a planned disconnect (to switch targets).
            // Do not auto-reconnect.
            ESP_LOGI(BLE_TAG, "Planned disconnect. Not auto-reconnecting.");
            g_requested_disconnect = false;
        } else {
            // This was an UNPLANNED disconnect (relay reset, out of range, etc.)
            // We must set this flag to true to re-initiate the connection process.
            ESP_LOGW(BLE_TAG, "Unplanned disconnect. Setting flag to auto-reconnect.");
            g_want_to_connect = true;
        }
        
        ESP_LOGI(BLE_TAG, "Restarting scan...");
        esp_ble_gap_start_scanning(0);
        break;
    }

    default:
        break;
    }
}


static void esp_gattc_cb(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param)
{
    if (event == ESP_GATTC_REG_EVT) {
        if (param->reg.status == ESP_GATT_OK) {
            gattc_profile_tab[param->reg.app_id].gattc_if = gattc_if;
        } else {
            ESP_LOGE(BLE_TAG, "reg app failed, app_id %04x, status %d",
                     param->reg.app_id,
                     param->reg.status);
            return;
        }
    }

    do {
        int idx;
        for (idx = 0; idx < GATTC_PROFILE_NUM; idx ++) {
            if (gattc_if == ESP_GATT_IF_NONE || 
                    gattc_if == gattc_profile_tab[idx].gattc_if) {
                if (gattc_profile_tab[idx].gattc_cb) {
                    gattc_profile_tab[idx].gattc_cb(event, gattc_if, param);
                }
            }
        }
    } while (0);
}

/**
 * @brief (This is now a public function defined in ble.h)
 * Initializes the entire BLE client stack.
 */
void ble_client_init(void)
{
    esp_err_t ret;

    // NVS Flash initialization is done in app_main

    ESP_ERROR_CHECK(esp_bt_controller_mem_release(ESP_BT_MODE_CLASSIC_BT));

    esp_bt_controller_config_t bt_cfg = BT_CONTROLLER_INIT_CONFIG_DEFAULT();
    ret = esp_bt_controller_init(&bt_cfg);
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s initialize controller failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_bt_controller_enable(ESP_BT_MODE_BLE);
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s enable controller failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_bluedroid_init();
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s init bluetooth failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_bluedroid_enable();
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s enable bluetooth failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_ble_gap_register_callback(gap_event_handler);
    if (ret) {
        ESP_LOGE(BLE_TAG, "gap register error, error code = %x", ret);
        return;
    }

    ret = esp_ble_gattc_register_callback(esp_gattc_cb);
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s gattc register failed, error code = %x", __func__, ret);
        return;
    }

    ret = esp_ble_gattc_app_register(GATTC_PROFILE_C_APP_ID);
    if (ret) {
        ESP_LOGE(BLE_TAG, "%s gattc app register failed, error code = %x", __func__, ret);
    }

    esp_err_t local_mtu_ret = esp_ble_gatt_set_local_mtu(500);
    if (local_mtu_ret) {
        ESP_LOGE(BLE_TAG, "set local  MTU failed, error code = %x", local_mtu_ret);
    }

    ESP_LOGI(BLE_TAG, "BLE Client Initialized Successfully");
}