#include "ble.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_system.h"
#include "esp_log.h"
#include "nvs_flash.h"
#include "esp_bt.h"
#include "esp_gap_ble_api.h"
#include "esp_gatts_api.h"
#include "esp_bt_defs.h"
#include "esp_bt_main.h"
#include "esp_gatt_common_api.h"
#include "esp_gattc_api.h" 

#include "nvs_flash.h"
#include "nvs.h"

#include "app_utils.h"
#include "mqtt.h"
#include "wifi.h"

#define BLE_TAG "BLE_APP"

// --- CONFIGURATION ---
#define DEVICE_NAME "ENGDSG_HOME"
#define PROFILE_NUM 2
#define PROFILE_APP_ID 0
#define PROFILE_RELAY_ID 1 

// --- CLIENT UUIDS (For Connecting to Relay) ---
#define REMOTE_SERVICE_UUID      0x1234
#define REMOTE_AUTH_CHAR_UUID    0x5679
#define REMOTE_CONTROL_CHAR_UUID 0x5678
#define REMOTE_STATUS_CHAR_UUID  0x5678 // The relay sends notifications on the control char

// --- SERVER UUIDS (For Mobile App - LEGACY 0xFF RANGE) ---
// Do NOT change these, or the Mobile App will break.
#define SERVICE_UUID_APP         0xAAAA 
#define CHAR_UUID_AUTH           0xFF01
#define CHAR_UUID_WIFI_SSID      0xFF02
#define CHAR_UUID_WIFI_PASS      0xFF03
#define CHAR_UUID_STATUS         0xFF04 
static uint16_t handle_status_val = 0;
static uint16_t handle_status_ccc = 0;

#define ESP_GATT_UUID_CHAR_CLIENT_CONFIG 0x2902


// --- GLOBAL SETTINGS ---
#define MQTT_GLOBAL_COOLDOWN_MS 1000
#define ZEPHYR_COMPANY_ID 0xFFFF 
#define ZEPHYR_PDU_SIZE 27

typedef struct {
    char ssid[33];
    char pass[65];
    esp_gatt_if_t gatts_if;
    uint16_t conn_id;
} wifi_prov_t;

// The Background Provisioning Task
static void wifi_test_task(void *pvParameters) {
    wifi_prov_t *prov = (wifi_prov_t *)pvParameters;
    uint8_t notify_data = 0;

    ESP_LOGW(BLE_TAG, "Testing Wi-Fi connection for SSID: %s", prov->ssid);

    // 1. Tell Wi-Fi to try connecting
    wifi_init_sta(prov->ssid, prov->pass);

    // 2. Wait indefinitely until we get a SUCCESS bit or a FAIL bit
    EventBits_t bits = xEventGroupWaitBits(wifi_event_group,
            WIFI_CONNECTED_BIT | WIFI_FAIL_BIT,
            pdFALSE, pdFALSE, portMAX_DELAY);

    // 3. Process the Result
    if (bits & WIFI_CONNECTED_BIT) {
        ESP_LOGI(BLE_TAG, "✅ Wi-Fi Connected! Saving credentials and notifying phone.");
        notify_data = 0x01; // SUCCESS
        
        // Notify the phone
        esp_ble_gatts_send_indicate(prov->gatts_if, prov->conn_id, handle_status_val, 1, &notify_data, false);
        
        // Save to NVS
        app_utils_save_wifi_credentials(prov->ssid, prov->pass);
        
        // Reboot to start standard operating mode
        ESP_LOGW(BLE_TAG, "🔄 System will restart in 3 seconds...");
        vTaskDelay(pdMS_TO_TICKS(3000));
        esp_restart();
    } 
    else if (bits & WIFI_FAIL_BIT) {
        ESP_LOGE(BLE_TAG, "❌ Wi-Fi Connection Failed (Wrong Password / No Signal)!");
        notify_data = 0x02; // FAIL
        
        // Notify the phone so the app can show an error
        esp_ble_gatts_send_indicate(prov->gatts_if, prov->conn_id, handle_status_val, 1, &notify_data, false);
        
        // Stop the Wi-Fi radio so the user can safely try again
        wifi_stop_sta();
    }

    // Cleanup memory and kill task
    free(prov);
    vTaskDelete(NULL);
}


// --- STATE VARIABLES ---
static int64_t g_last_mqtt_send_time = 0;
static char stored_secret_key[33] = {0}; 
static bool is_authenticated = false;   
static uint16_t conn_id_app = 0xffff;    

// --- RELAY CONNECTION STATE ---
static bool g_waiting_for_scan_stop = false;
static bool g_is_relay_connected = false;
static uint16_t g_relay_conn_id = 0;

static esp_bd_addr_t g_target_relay_bda = {0};
static esp_ble_addr_type_t g_target_relay_type = BLE_ADDR_TYPE_PUBLIC; 

static bool g_cmd_pending_pair = false;    
static bool g_cmd_pending_control = false; 
static bool g_cmd_pending_forget = false;  // True while running a forget_relay (switch off + drop)
static uint8_t g_pending_val = 0;          
static char g_pending_serial[7] = {0};     

// Handles for Relay Characteristics
static uint16_t g_relay_char_handle_auth = 0;
static uint16_t g_relay_char_handle_control = 0;

// --- ATTRIBUTE HANDLES (Server) ---
static uint16_t handle_auth = 0;
static uint16_t handle_ssid = 0;
static uint16_t handle_pass = 0;
static uint16_t handle_status = 0;

// --- BUFFER ---
static char auth_buffer[64] = {0}; 
static int auth_buffer_len = 0;

typedef struct {
    uint8_t mac[6];                 // The MAC address of the motion beacon
    int64_t last_alarm_sent_time;   // Time (ms) we last sent an ALARM to MQTT
    bool is_currently_moving;       // Flag: Was the last known state 'Motion'?
} beacon_cache_entry_t;

// --- GLOBAL VARIABLES (in ble.c) ---
#define MAX_BEACONS_TO_TRACK 10
#define ALARM_INTERVAL_MS    10000 // 10 seconds (1 minute / 6 = 10 seconds)

static beacon_cache_entry_t s_beacon_cache[MAX_BEACONS_TO_TRACK] = {0};


// --- FUNCTION PROTOTYPES ---
static void gatts_profile_app_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param);
static void gattc_profile_event_handler(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param);

static esp_ble_scan_params_t ble_scan_params = {
    .scan_type              = BLE_SCAN_TYPE_ACTIVE,
    .own_addr_type          = BLE_ADDR_TYPE_RANDOM, // 🛠️ CHANGED: Catches Zephyr random MACs
    .scan_filter_policy     = BLE_SCAN_FILTER_ALLOW_ALL,
    .scan_interval          = 0x50,
    .scan_window            = 0x30, 
    .scan_duplicate         = BLE_SCAN_DUPLICATE_DISABLE 
};
// --- PROFILE STRUCTS ---
struct gatts_profile_inst {
    esp_gatts_cb_t gatts_cb;
    uint16_t gatts_if;
    uint16_t app_id;
    uint16_t service_handle;
    esp_gatt_srvc_id_t service_id;
    uint16_t char_handle;
    esp_bt_uuid_t char_uuid;
    esp_gatt_perm_t perm;
};

struct gattc_profile_inst {
    esp_gattc_cb_t gattc_cb;
    uint16_t gattc_if;
    uint16_t app_id;
    uint16_t conn_id;
    uint16_t service_start_handle;
    uint16_t service_end_handle;
    uint16_t char_handle;
    esp_bd_addr_t remote_bda;
};

static struct gatts_profile_inst gl_profile_tab[1] = {
    [0] = {
        .gatts_cb = gatts_profile_app_event_handler,
        .gatts_if = ESP_GATT_IF_NONE,
    }
};

static struct gattc_profile_inst gl_client_tab[1] = {
    [0] = {
        .gattc_cb = gattc_profile_event_handler,
        .gattc_if = ESP_GATT_IF_NONE,
        .app_id = PROFILE_RELAY_ID,
    }
};

static char temp_ssid[33] = {0};
static char temp_pass[65] = {0};
static int ssid_idx = 0;
static int pass_idx = 0;
// --- PUBLIC FUNCTIONS ---



void ble_set_secret_key(const char* key) {
    snprintf(stored_secret_key, sizeof(stored_secret_key), "%s", key);
}

// --- WHITELIST / TRACKING STRUCTURES ---
#define MAX_PAIRED_RELAYS 5        // Max devices to track
#define RELAY_TIMEOUT_MS  60000    // 60 Seconds before marking "Offline"

typedef struct {
    uint8_t mac[6];            // The unique address of the relay
    bool is_paired;            // Is this slot in use?
    int64_t last_seen_time;    // Timestamp of last advertisement
    bool is_online;            // Current status (to avoid spamming MQTT)
} paired_relay_t;

// The actual list (starts empty)
static paired_relay_t s_paired_relays[MAX_PAIRED_RELAYS] = {0};

// --- WHITELIST HELPER FUNCTIONS ---
void save_whitelist_to_nvs(void) {
    nvs_handle_t my_handle;
    esp_err_t err;

    // Open
    err = nvs_open("storage", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        ESP_LOGE(BLE_TAG, "Error (%s) opening NVS handle!", esp_err_to_name(err));
        return;
    }

    // Write
    err = nvs_set_blob(my_handle, "relay_list", s_paired_relays, sizeof(s_paired_relays));
    if (err != ESP_OK) ESP_LOGE(BLE_TAG, "Failed to save whitelist to NVS!");
    
    // Commit
    err = nvs_commit(my_handle);
    if (err != ESP_OK) ESP_LOGE(BLE_TAG, "Failed to commit NVS updates!");

    // Close
    nvs_close(my_handle);
    ESP_LOGI(BLE_TAG, "💾 Whitelist Saved to Flash.");
}

static void delayed_restart_cb(TimerHandle_t xTimer) {
    ESP_LOGW("SYSTEM", "Timer expired. Restarting now...");
    esp_restart();
}

void load_whitelist_from_nvs(void) {
    nvs_handle_t my_handle;
    esp_err_t err;

    // Open
    err = nvs_open("storage", NVS_READWRITE, &my_handle);
    if (err != ESP_OK) {
        ESP_LOGW(BLE_TAG, "NVS empty or init failed. Starting with empty whitelist.");
        return;
    }

    // Read
    size_t required_size = sizeof(s_paired_relays);
    err = nvs_get_blob(my_handle, "relay_list", s_paired_relays, &required_size);

    if (err == ESP_OK) {
        ESP_LOGI(BLE_TAG, "📂 Whitelist Loaded from Flash.");
        
        // IMPORTANT: Reset runtime states!
        // The saved "last_seen_time" is meaningless after a reboot.
        int64_t now = esp_timer_get_time() / 1000;
        for (int i = 0; i < MAX_PAIRED_RELAYS; i++) {
            if (s_paired_relays[i].is_paired) {
                // Mark as offline initially until we scan them again
                s_paired_relays[i].is_online = false; 
                s_paired_relays[i].last_seen_time = now - (RELAY_TIMEOUT_MS + 1000); // Force timeout state
                
                ESP_LOGI(BLE_TAG, " -> Restored Device: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(s_paired_relays[i].mac));
            }
        }
    } else {
        ESP_LOGW(BLE_TAG, "No saved whitelist found.");
    }

    // Close
    nvs_close(my_handle);
}


// Returns the index (0-4) if found, or -1 if not found
int get_relay_index(uint8_t *mac) {
    for (int i = 0; i < MAX_PAIRED_RELAYS; i++) {
        if (s_paired_relays[i].is_paired && memcmp(s_paired_relays[i].mac, mac, 6) == 0) {
            return i;
        }
    }
    return -1;
}

void add_to_whitelist(uint8_t *mac) {
    // 1. Check if already exists
    if (get_relay_index(mac) != -1) return;

    // 2. Find an empty slot
    for (int i = 0; i < MAX_PAIRED_RELAYS; i++) {
        if (!s_paired_relays[i].is_paired) {
            memcpy(s_paired_relays[i].mac, mac, 6);
            s_paired_relays[i].is_paired = true;
            s_paired_relays[i].last_seen_time = esp_timer_get_time() / 1000;
            s_paired_relays[i].is_online = false; // Start offline; the scan handler announces "online" on the next beacon
            
            ESP_LOGI(BLE_TAG, "✅ Added Relay to Whitelist: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(mac));
            
            // --- NEW: SAVE TO NVS ---
            save_whitelist_to_nvs();
            // ------------------------
            
            return;
        }
    }
    ESP_LOGW(BLE_TAG, "⚠️ Whitelist full! Cannot track new relay.");
}

// Remove a relay from the whitelist and persist the change to NVS.
void remove_from_whitelist(uint8_t *mac) {
    int idx = get_relay_index(mac);
    if (idx < 0) {
        ESP_LOGW(BLE_TAG, "Relay not in whitelist, nothing to remove: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(mac));
        return;
    }

    // Zeroing the slot also clears is_paired (back to a free slot).
    memset(&s_paired_relays[idx], 0, sizeof(paired_relay_t));
    save_whitelist_to_nvs();

    ESP_LOGW(BLE_TAG, "🗑️ Removed Relay from Whitelist: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(mac));
}

void print_whitelist_debug(void) {
    ESP_LOGW(BLE_TAG, "--- CURRENT WHITELIST ---");
    
    bool empty = true;
    for (int i = 0; i < MAX_PAIRED_RELAYS; i++) {
        if (s_paired_relays[i].is_paired) {
            empty = false;
            // Calculate how many seconds ago we saw it
            int64_t seconds_ago = (esp_timer_get_time() / 1000 - s_paired_relays[i].last_seen_time) / 1000;
            
            ESP_LOGW(BLE_TAG, "[Slot %d] MAC: " ESP_BD_ADDR_STR " | Online: %s | Last Seen: %llds ago", 
                     i, 
                     ESP_BD_ADDR_HEX(s_paired_relays[i].mac),
                     s_paired_relays[i].is_online ? "YES" : "NO",
                     seconds_ago);
        }
    }

    if (empty) {
        ESP_LOGW(BLE_TAG, "Whitelist is EMPTY.");
    }
    ESP_LOGW(BLE_TAG, "-------------------------");
}

void ble_connect_and_send(uint8_t *mac_addr, bool is_pairing, uint8_t *data) {
    
    // 1. Setup Target & Data
    memcpy(g_target_relay_bda, mac_addr, 6);

    // Auto-detect Random/Public Address
    if ((mac_addr[0] & 0xC0) == 0xC0) {
        g_target_relay_type = BLE_ADDR_TYPE_RANDOM;
    } else {
        g_target_relay_type = BLE_ADDR_TYPE_PUBLIC;
    }

    if (is_pairing) {
        g_cmd_pending_pair = true;
        g_cmd_pending_control = false;
        memcpy(g_pending_serial, data, 6); 
        ESP_LOGI(BLE_TAG, "Queueing PAIR for " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_target_relay_bda));
    } else {
        g_cmd_pending_pair = false;
        g_cmd_pending_control = true;
        g_pending_val = data[0]; 
        ESP_LOGI(BLE_TAG, "Queueing CONTROL for " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_target_relay_bda));
    }

    // 2. Stop Scan and Wait Synchronously 
    esp_ble_gap_stop_scanning(); 
    vTaskDelay(pdMS_TO_TICKS(250)); // 250ms delay to guarantee the radio halts
    
    // 3. Connect Directly
    esp_err_t err = esp_ble_gattc_open(gl_client_tab[0].gattc_if, g_target_relay_bda, g_target_relay_type, true);

    if (err != ESP_OK) {
        ESP_LOGE(BLE_TAG, "❌ GATTC Open failed (0x%x). Retrying in 500ms...", err);
        vTaskDelay(pdMS_TO_TICKS(500));
        esp_ble_gattc_open(gl_client_tab[0].gattc_if, g_target_relay_bda, g_target_relay_type, true);
    }
}

// --- FORGET A RELAY (called when the relay is deleted server-side) ---
// The relay holds no persistent bond, so "forgetting" it means two things:
//   1. Drop it from THIS hub's NVS whitelist (the only persistent state) — this
//      always succeeds and is what we acknowledge to the server.
//   2. Best-effort: connect over BLE and switch it OFF so a deleted smart plug
//      doesn't stay powered. If the relay is unreachable this just fails quietly.
void ble_forget_relay(uint8_t *mac_addr) {
    // 1. Persistent part — always succeeds.
    remove_from_whitelist(mac_addr);

    // 2. Acknowledge immediately. The "forget" is the meaningful guarantee
    //    (so the device can be re-added); the switch-off below is best-effort.
    mqtt_send_command_response("forget_relay", "success", "Relay forgotten");

    // 3. Best-effort switch OFF.
    memcpy(g_target_relay_bda, mac_addr, 6);
    if ((mac_addr[0] & 0xC0) == 0xC0) {
        g_target_relay_type = BLE_ADDR_TYPE_RANDOM;
    } else {
        g_target_relay_type = BLE_ADDR_TYPE_PUBLIC;
    }

    g_cmd_pending_pair = false;
    g_cmd_pending_control = false;
    g_cmd_pending_forget = true;
    g_pending_val = 0; // 0 = OFF

    ESP_LOGI(BLE_TAG, "Queueing FORGET (switch off) for " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_target_relay_bda));

    esp_ble_gap_stop_scanning();
    vTaskDelay(pdMS_TO_TICKS(250));

    esp_err_t err = esp_ble_gattc_open(gl_client_tab[0].gattc_if, g_target_relay_bda, g_target_relay_type, true);
    if (err != ESP_OK) {
        // No DISCONNECT event will fire, so clear state and resume scanning ourselves.
        ESP_LOGW(BLE_TAG, "⚠️ Forget: could not open connection (relay offline?). Already forgotten locally.");
        g_cmd_pending_forget = false;
        vTaskDelay(pdMS_TO_TICKS(200));
        esp_ble_gap_start_scanning(0);
    }
}

// --- BEACON PARSING (MOTION) ---
static esp_ble_adv_params_t adv_params = {
    .adv_int_min        = 0x20,
    .adv_int_max        = 0x40,
    .adv_type           = ADV_TYPE_IND,
    .own_addr_type      = BLE_ADDR_TYPE_PUBLIC,
    .channel_map        = ADV_CHNL_ALL,
    .adv_filter_policy = ADV_FILTER_ALLOW_SCAN_ANY_CON_ANY,
};

static esp_ble_adv_data_t adv_data = {
    .set_scan_rsp = false,
    .include_name = true,
    .include_txpower = true,
    .flag = (ESP_BLE_ADV_FLAG_GEN_DISC | ESP_BLE_ADV_FLAG_BREDR_NOT_SPT),
};

static beacon_cache_entry_t* find_or_create_cache_entry(uint8_t *mac_addr) {
    // 1. Try to find existing entry
    for (int i = 0; i < MAX_BEACONS_TO_TRACK; i++) {
        if (memcmp(s_beacon_cache[i].mac, mac_addr, 6) == 0) {
            return &s_beacon_cache[i];
        }
    }

    // 2. No match found, find an empty slot (all zeros)
    for (int i = 0; i < MAX_BEACONS_TO_TRACK; i++) {
        // Check if the MAC is all zeros (initial state)
        if (s_beacon_cache[i].mac[0] == 0x00 && 
            s_beacon_cache[i].mac[1] == 0x00 &&
            s_beacon_cache[i].mac[2] == 0x00) // Check first 3 bytes is usually enough
        {
            memcpy(s_beacon_cache[i].mac, mac_addr, 6);
            // Initialize timestamps for the new entry
            s_beacon_cache[i].last_alarm_sent_time = 0;
            s_beacon_cache[i].is_currently_moving = false;
            ESP_LOGI(BLE_TAG, "New beacon registered.");
            return &s_beacon_cache[i];
        }
    }

    // 3. Cache is full (return NULL)
    ESP_LOGW(BLE_TAG, "Beacon cache is full! Dropping packet from new MAC.");
    return NULL;
}

static void parse_zephyr_beacon_data(uint8_t *adv_data, uint8_t adv_len, uint8_t *mac_addr)
{
    uint8_t *mfg_data = NULL;
    uint8_t mfg_data_len = 0;
    int64_t current_time_ms = esp_timer_get_time() / 1000;

    mfg_data = esp_ble_resolve_adv_data(adv_data, ESP_BLE_AD_MANUFACTURER_SPECIFIC_TYPE, &mfg_data_len);

    if (mfg_data == NULL) return;

    // 1. Is it our Zephyr Beacon? (Company ID 0xFFFF)
    if (mfg_data_len >= 2 && mfg_data[0] == 0xFF && mfg_data[1] == 0xFF) {
        
        // 🛠️ NEW: Log it so we can see the Hub actually catching it!
        ESP_LOGI(BLE_TAG, "🔎 Zephyr Beacon Spotted! MAC: %02X:%02X:%02X:%02X:%02X:%02X, Len: %d", 
                 mac_addr[0], mac_addr[1], mac_addr[2], mac_addr[3], mac_addr[4], mac_addr[5], mfg_data_len);

        // 2. Relaxed Length Check (Accepts 26 or 27 bytes depending on how Zephyr packed it)
        if (mfg_data_len < 26) {
            ESP_LOGW(BLE_TAG, "Payload too short (%d bytes). Ignoring.", mfg_data_len);
            return;
        }

        // 3. Extract Motion State Safely
        // If it's 26 bytes, motion is at index 25. If 27 bytes, motion is at index 26.
        uint8_t current_motion_state = (mfg_data_len == 27) ? mfg_data[26] : mfg_data[25];

        beacon_cache_entry_t *entry = find_or_create_cache_entry(mac_addr);
        if (entry == NULL) return; // Cache full

        // --- ALARM/TRIGGER LOGIC ---
        if (current_motion_state == 0x01) { // Motion Detected (Active)
            bool should_send = false;

            if (!entry->is_currently_moving) {
                ESP_LOGW(BLE_TAG, "🔥 FIRST MOTION DETECTED! Sending instantly.");
                should_send = true;
            } 
            else if (current_time_ms - entry->last_alarm_sent_time >= ALARM_INTERVAL_MS) {
                ESP_LOGI(BLE_TAG, "⏱️ Motion still active. Sending throttled update.");
                should_send = true;
            }

            if (should_send) {
                entry->last_alarm_sent_time = current_time_ms;
                entry->is_currently_moving = true;
                // Pass the correct offset for the nonce/ciphertext
                mqtt_publish_motion_event(mac_addr, &mfg_data[2], &mfg_data[10], current_motion_state);
            }
        } 
        else { 
            entry->is_currently_moving = false;
        }
    }
}

// --- GAP HANDLER ---
static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param) {
    switch (event) {
    case ESP_GAP_BLE_ADV_DATA_SET_COMPLETE_EVT:
        esp_ble_gap_start_advertising(&adv_params);
        break;

    case ESP_GAP_BLE_ADV_START_COMPLETE_EVT:
        if (param->adv_start_cmpl.status == ESP_BT_STATUS_SUCCESS) {
            ESP_LOGI(BLE_TAG, "Adv started. Starting Scan...");
            esp_ble_gap_set_scan_params(&ble_scan_params);
        }
        break;

    case ESP_GAP_BLE_SCAN_PARAM_SET_COMPLETE_EVT:
        esp_ble_gap_start_scanning(0); // Continuous Scan
        break;

 case ESP_GAP_BLE_SCAN_RESULT_EVT: {
        esp_ble_gap_cb_param_t *scan_result = (esp_ble_gap_cb_param_t *)param;
        if (scan_result->scan_rst.search_evt == ESP_GAP_SEARCH_INQ_RES_EVT) {
            
            // 1. Check if the MAC address matches a Whitelisted Relay
            int idx = get_relay_index(scan_result->scan_rst.bda);

            if (idx != -1) {
                // ==========================================
                // IT IS A RELAY - PROCESS ENERGY DATA
                // ==========================================
                s_paired_relays[idx].last_seen_time = esp_timer_get_time() / 1000;
                
                if (s_paired_relays[idx].is_online == false) {
                    s_paired_relays[idx].is_online = true;
                    ESP_LOGI(BLE_TAG, "🌍 Relay is Back Online: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(s_paired_relays[idx].mac));
                    mqtt_send_device_status(s_paired_relays[idx].mac, "online");
                }

                uint8_t manuf_len = 0;
                uint8_t *manuf_data = esp_ble_resolve_adv_data(scan_result->scan_rst.ble_adv, 
                                                               ESP_BLE_AD_MANUFACTURER_SPECIFIC_TYPE, 
                                                               &manuf_len);

                // Ensure it is our complete 22-byte payload
                if (manuf_data != NULL && manuf_len == 22) {
                    static uint32_t last_relay_send_time[MAX_PAIRED_RELAYS] = {0}; 
                    uint32_t current_time = xTaskGetTickCount() * portTICK_PERIOD_MS;
                    
                    if (current_time - last_relay_send_time[idx] >= 5000) {
                        last_relay_send_time[idx] = current_time;

                        char hex_payload[45]; 
                        for (int i = 0; i < 22; i++) {
                            sprintf(&hex_payload[i * 2], "%02X", manuf_data[i]);
                        }
                        mqtt_publish_energy(s_paired_relays[idx].mac, manuf_data, manuf_len);
                        ESP_LOGI(BLE_TAG, "Forwarded encrypted energy data to Server for Relay %d", idx);
                    }
                }
            } else {
                // ==========================================
                // NOT A RELAY - PROCESS AS ZEPHYR MOTION SENSOR
                // ==========================================
                parse_zephyr_beacon_data(
                    scan_result->scan_rst.ble_adv,
                    scan_result->scan_rst.adv_data_len + scan_result->scan_rst.scan_rsp_len,
                    scan_result->scan_rst.bda
                );
            }
        }
        break;
    }

    case ESP_GAP_BLE_SCAN_STOP_COMPLETE_EVT:
        if (g_waiting_for_scan_stop) {
            g_waiting_for_scan_stop = false;
            ESP_LOGI(BLE_TAG, "Scan Stopped. Now Connecting to Relay...");
            
            esp_ble_gattc_open(gl_client_tab[0].gattc_if, 
                               g_target_relay_bda, 
                               g_target_relay_type, 
                               true);
        }
        break;

    default: break;
    }
}

// --- SERVER HANDLER (LEGACY MOBILE APP) ---
static void gatts_profile_app_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param) {
    switch (event) {
    case ESP_GATTS_REG_EVT:
        esp_ble_gap_set_device_name(DEVICE_NAME);
        esp_ble_gap_config_adv_data(&adv_data);
        gl_profile_tab[0].service_id.is_primary = true;
        gl_profile_tab[0].service_id.id.inst_id = 0x00;
        gl_profile_tab[0].service_id.id.uuid.len = ESP_UUID_LEN_16;
        gl_profile_tab[0].service_id.id.uuid.uuid.uuid16 = SERVICE_UUID_APP;
        esp_ble_gatts_create_service(gatts_if, &gl_profile_tab[0].service_id, 12);
        break;

    case ESP_GATTS_CREATE_EVT:
        gl_profile_tab[0].service_handle = param->create.service_handle;
        esp_bt_uuid_t uuid; uuid.len = ESP_UUID_LEN_16;
        uuid.uuid.uuid16 = CHAR_UUID_AUTH; // 0xFF01
        esp_ble_gatts_add_char(gl_profile_tab[0].service_handle, &uuid, ESP_GATT_PERM_WRITE, ESP_GATT_CHAR_PROP_BIT_WRITE, NULL, NULL);
        break;

    case ESP_GATTS_ADD_CHAR_EVT:
        // 1. If we just added AUTH (FF01), add SSID (FF02)
        if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_AUTH) {
            handle_auth = param->add_char.attr_handle;
            esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16; u.uuid.uuid16 = CHAR_UUID_WIFI_SSID;
            esp_ble_gatts_add_char(gl_profile_tab[0].service_handle, &u, ESP_GATT_PERM_WRITE, ESP_GATT_CHAR_PROP_BIT_WRITE, NULL, NULL);
        } 
        // 2. If we just added SSID (FF02), add PASS (FF03)
        else if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_WIFI_SSID) {
            handle_ssid = param->add_char.attr_handle;
            esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16; u.uuid.uuid16 = CHAR_UUID_WIFI_PASS;
            esp_ble_gatts_add_char(gl_profile_tab[0].service_handle, &u, ESP_GATT_PERM_WRITE, ESP_GATT_CHAR_PROP_BIT_WRITE, NULL, NULL);
        } 
        // 3. If we just added PASS (FF03), add STATUS (FF04)
        else if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_WIFI_PASS) {
            handle_pass = param->add_char.attr_handle;
            esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16; u.uuid.uuid16 = CHAR_UUID_STATUS;
            // Note: Added PERM_READ here just in case
            esp_ble_gatts_add_char(gl_profile_tab[0].service_handle, &u, ESP_GATT_PERM_READ, ESP_GATT_CHAR_PROP_BIT_READ | ESP_GATT_CHAR_PROP_BIT_NOTIFY, NULL, NULL);
        } 
        // 4. If we just added STATUS (FF04), save handle and add Descriptor (CCCD)
        else if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_STATUS) {
            handle_status_val = param->add_char.attr_handle;
            ESP_LOGI(BLE_TAG, "✅ Status Char Added. Handle: %d", handle_status_val);

            // Add the Client Config Descriptor (0x2902) so the phone can subscribe
            esp_bt_uuid_t desc_uuid;
            desc_uuid.len = ESP_UUID_LEN_16;
            desc_uuid.uuid.uuid16 = ESP_GATT_UUID_CHAR_CLIENT_CONFIG; 
            esp_ble_gatts_add_char_descr(gl_profile_tab[0].service_handle, &desc_uuid,
                                        ESP_GATT_PERM_READ | ESP_GATT_PERM_WRITE, NULL, NULL);
        }
        break;

    case ESP_GATTS_ADD_CHAR_DESCR_EVT:
        if (param->add_char_descr.descr_uuid.uuid.uuid16 == ESP_GATT_UUID_CHAR_CLIENT_CONFIG) {
            handle_status_ccc = param->add_char_descr.attr_handle;
            // NOW we start the service
            esp_ble_gatts_start_service(gl_profile_tab[0].service_handle);
        }
        break;

    case ESP_GATTS_CONNECT_EVT:
        conn_id_app = param->connect.conn_id;
        memset(auth_buffer, 0, sizeof(auth_buffer));
        auth_buffer_len = 0;
        break;

    case ESP_GATTS_DISCONNECT_EVT:
        is_authenticated = false;
        // Resume Scan via Advertising restart (GAP handler does it)
        esp_ble_gap_start_advertising(&adv_params);
        break;

case ESP_GATTS_WRITE_EVT: {
    ESP_LOGI("GATTS", "Write event, handle %d, len %d", param->write.handle, param->write.len);

    // --- 1. Handle Notifications Toggle ---
    if (param->write.handle == handle_status_ccc) {
        uint16_t descr_value = param->write.value[1] << 8 | param->write.value[0];
        if (descr_value == 0x0001) {
            ESP_LOGI(BLE_TAG, "📱 Phone enabled notifications on FF04");
        }
    }

    // --- 2. Handle Auth Key ---
    if (param->write.handle == handle_auth) {
        is_authenticated = true; 
        // Reset indices here because a new provisioning session has started
        ssid_idx = 0;
        pass_idx = 0;
        memset(temp_ssid, 0, sizeof(temp_ssid));
        memset(temp_pass, 0, sizeof(temp_pass));
        ESP_LOGW("GATTS", "✅ BLE AUTHENTICATED");
    }
    
    // --- 3. Handle SSID ---
    else if (param->write.handle == handle_ssid && is_authenticated) {
        // Append bytes safely without checking is_prep
        int len_to_copy = param->write.len;
        if (ssid_idx + len_to_copy > 32) len_to_copy = 32 - ssid_idx;

        memcpy(temp_ssid + ssid_idx, param->write.value, len_to_copy);
        ssid_idx += len_to_copy;
        temp_ssid[ssid_idx] = '\0'; 
        
        ESP_LOGI("GATTS", "Current SSID Buffer [%d]: %s", ssid_idx, temp_ssid);
    }
    // --- 4. Handle Password & Finalize ---
    else if (param->write.handle == handle_pass && is_authenticated) {
        // Append bytes for password too!
        int len_to_copy = param->write.len;
        if (pass_idx + len_to_copy > 64) len_to_copy = 64 - pass_idx;

        memcpy(temp_pass + pass_idx, param->write.value, len_to_copy);
        pass_idx += len_to_copy;
        temp_pass[pass_idx] = '\0';

        ESP_LOGI("GATTS", "Current Password Buffer [%d]: %s", pass_idx, temp_pass);

        if (param->write.need_rsp) {
            esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, ESP_GATT_OK, NULL);
        }

        // --- 🛠️ REPLACED LOGIC START ---
        if (strlen(temp_ssid) > 0 && strlen(temp_pass) > 0) {
            ESP_LOGI(BLE_TAG, "Credentials complete. Spawning Wi-Fi test task...");

            // Allocate memory for the task parameters
            wifi_prov_t *prov_data = malloc(sizeof(wifi_prov_t));
            strncpy(prov_data->ssid, temp_ssid, sizeof(prov_data->ssid));
            strncpy(prov_data->pass, temp_pass, sizeof(prov_data->pass));
            prov_data->gatts_if = gatts_if;
            prov_data->conn_id = param->write.conn_id;

            // Spawn the FreeRTOS task to test the Wi-Fi in the background
            xTaskCreate(wifi_test_task, "wifi_test_task", 4096, prov_data, 5, NULL);
            
            // Note: We MUST reset the temp buffers so the user can try again if they fail
            memset(temp_ssid, 0, sizeof(temp_ssid));
            memset(temp_pass, 0, sizeof(temp_pass));
            ssid_idx = 0;
            pass_idx = 0;
        }
    }
    // Standard response for any other write requests
    if (param->write.need_rsp && param->write.handle != handle_pass) {
        esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, ESP_GATT_OK, NULL);
    }
    break;
}
    
    default: break;
    }
}

static void gattc_profile_event_handler(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param) {
    esp_ble_gattc_cb_param_t *p_data = (esp_ble_gattc_cb_param_t *)param;

    switch (event) {
    case ESP_GATTC_OPEN_EVT:
        if (p_data->open.status != ESP_GATT_OK) {
            ESP_LOGE(BLE_TAG, "❌ Connection Failed (Status %d)", p_data->open.status);
            g_is_relay_connected = false;
            vTaskDelay(pdMS_TO_TICKS(100));
            esp_ble_gap_start_scanning(0); 
            break;
        }
        ESP_LOGI(BLE_TAG, "✅ Connected. Searching Services...");
        g_relay_conn_id = p_data->open.conn_id;
        g_is_relay_connected = true;
        esp_ble_gattc_search_service(gattc_if, g_relay_conn_id, NULL);
        break;

    case ESP_GATTC_SEARCH_RES_EVT:

        if (p_data->search_res.srvc_id.uuid.len == ESP_UUID_LEN_16) {
            ESP_LOGW(BLE_TAG, "🔎 Found Service UUID: 0x%04x", p_data->search_res.srvc_id.uuid.uuid.uuid16);
        } else {
            ESP_LOGW(BLE_TAG, "🔎 Found Service UUID: (128-bit)");
        }

        // Log every service found to debug UUID mismatch
        if (p_data->search_res.srvc_id.uuid.len == ESP_UUID_LEN_16) {
            ESP_LOGI(BLE_TAG, "🔎 Found Service UUID: 0x%04x (Start: %d, End: %d)", 
                     p_data->search_res.srvc_id.uuid.uuid.uuid16, 
                     p_data->search_res.start_handle, 
                     p_data->search_res.end_handle);
        }

        if (p_data->search_res.srvc_id.uuid.uuid.uuid16 == REMOTE_SERVICE_UUID) {
            ESP_LOGW(BLE_TAG, "✅ MATCHED TARGET RELAY SERVICE!");
            gl_client_tab[0].service_start_handle = p_data->search_res.start_handle;
            gl_client_tab[0].service_end_handle = p_data->search_res.end_handle;
        }
        break;

    case ESP_GATTC_SEARCH_CMPL_EVT:
        ESP_LOGI(BLE_TAG, "Service Search Complete. Resolving Handles...");
        
        // Safety Delay: Give the stack a moment to settle
        vTaskDelay(pdMS_TO_TICKS(50)); 

        uint16_t count = 1;
        esp_gattc_char_elem_t char_elem;
        esp_bt_uuid_t filter_uuid;
        filter_uuid.len = ESP_UUID_LEN_16;

        // 1. Get Auth Handle
        filter_uuid.uuid.uuid16 = REMOTE_AUTH_CHAR_UUID;
        count = 1;
        esp_ble_gattc_get_char_by_uuid(gattc_if, g_relay_conn_id, 
                                       gl_client_tab[0].service_start_handle, 
                                       gl_client_tab[0].service_end_handle, 
                                       filter_uuid, &char_elem, &count);
        if (count > 0) g_relay_char_handle_auth = char_elem.char_handle;

        // 2. Get Control Handle
        filter_uuid.uuid.uuid16 = REMOTE_CONTROL_CHAR_UUID;
        count = 1; 
        esp_ble_gattc_get_char_by_uuid(gattc_if, g_relay_conn_id, 
                                       gl_client_tab[0].service_start_handle, 
                                       gl_client_tab[0].service_end_handle, 
                                       filter_uuid, &char_elem, &count);
        if (count > 0) g_relay_char_handle_control = char_elem.char_handle;

        // 3. Get Status Handle
        filter_uuid.uuid.uuid16 = REMOTE_STATUS_CHAR_UUID;
        count = 1;
        esp_ble_gattc_get_char_by_uuid(gattc_if, g_relay_conn_id, 
                                       gl_client_tab[0].service_start_handle, 
                                       gl_client_tab[0].service_end_handle, 
                                       filter_uuid, &char_elem, &count);
        
        if (count > 0) {
            ESP_LOGI(BLE_TAG, "Enabling Notify on Handle %d", char_elem.char_handle);
            esp_ble_gattc_register_for_notify(gattc_if, g_target_relay_bda, char_elem.char_handle);
        }

        // --- EXECUTE PENDING COMMAND ---
        esp_err_t err;

        // Both Pairing and Control require writing to the AUTH characteristic first!
        if (g_cmd_pending_pair || g_cmd_pending_control || g_cmd_pending_forget) {
            if (g_relay_char_handle_auth > 0) {
                ESP_LOGW(BLE_TAG, "📤 Sending AUTH to Handle %d", g_relay_char_handle_auth);
                
                // If pairing, use the explicit serial. If controlling, use the Relay's MAC address.
                uint8_t *auth_data = g_cmd_pending_pair ? (uint8_t*)g_pending_serial : g_target_relay_bda;

                err = esp_ble_gattc_write_char(gattc_if, g_relay_conn_id, g_relay_char_handle_auth, 
                                         6, auth_data, 
                                         ESP_GATT_WRITE_TYPE_RSP, ESP_GATT_AUTH_REQ_NONE);
                if (err != ESP_OK) ESP_LOGE(BLE_TAG, "Auth Write Failed (0x%x)", err);
            } else {
                ESP_LOGE(BLE_TAG, "❌ Auth Handle NOT Found!");
            }
        }
        break;

    case ESP_GATTC_NOTIFY_EVT:
        if (p_data->notify.value_len == 1) {
            uint8_t state = p_data->notify.value[0];
            ESP_LOGW(BLE_TAG, "🔔 RELAY CONFIRMED STATE: %d", state);

            // During a forget we already ack'd "forget_relay"; don't also emit a relay_state ack.
            if (!g_cmd_pending_forget) {
                char msg[32];
                sprintf(msg, "State Changed to %s", state == 1 ? "ON" : "OFF");
                mqtt_send_command_response("relay_state", "success", msg);
            }

            // Disconnect immediately after confirmation
            esp_ble_gattc_close(gattc_if, g_relay_conn_id);
        }
        break;

    case ESP_GATTC_WRITE_CHAR_EVT:
        if (p_data->write.status == ESP_GATT_OK) {
            
            // 1. Auth Handle Success
            if (p_data->write.handle == g_relay_char_handle_auth) {
                if (g_cmd_pending_pair) {
                    // We were pairing. It succeeded. Disconnect.
                    ESP_LOGI(BLE_TAG, "✅ Pair Write Success. Disconnecting...");
                    mqtt_send_command_response("pair", "success", "Pairing Successful");
                    esp_ble_gattc_close(gattc_if, g_relay_conn_id);
                    add_to_whitelist(g_target_relay_bda);
                    // Announce "online" immediately at pair time, then mark the
                    // whitelist entry online so the next beacon won't re-announce.
                    mqtt_send_device_status(g_target_relay_bda, "online");
                    int paired_idx = get_relay_index(g_target_relay_bda);
                    if (paired_idx >= 0) s_paired_relays[paired_idx].is_online = true;
                    g_cmd_pending_pair = false;
                } else if (g_cmd_pending_control || g_cmd_pending_forget) {
                    // Control (or forget's best-effort switch-off). Auth OK → send value.
                    ESP_LOGI(BLE_TAG, "✅ Control Auth Success. Now sending COMMAND...");
                    esp_err_t err = esp_ble_gattc_write_char(gattc_if, g_relay_conn_id, g_relay_char_handle_control, 
                                             1, &g_pending_val, 
                                             ESP_GATT_WRITE_TYPE_RSP, ESP_GATT_AUTH_REQ_NONE);
                    if (err != ESP_OK) ESP_LOGE(BLE_TAG, "Control Write Failed (0x%x)", err);
                }
            }
            // 2. Control Handle Success (🚨 UPDATED LOGIC 🚨)
            else if (p_data->write.handle == g_relay_char_handle_control) {
                if (g_cmd_pending_forget) {
                    // Forget was already ack'd + removed from whitelist in
                    // ble_forget_relay(); this was just the best-effort switch-OFF.
                    ESP_LOGI(BLE_TAG, "✅ Forgotten relay switched OFF.");
                    g_cmd_pending_forget = false;
                    esp_ble_gattc_close(gattc_if, g_relay_conn_id);
                } else {
                    ESP_LOGI(BLE_TAG, "✅ Control Write Success. State updated!");

                    // Immediately inform the backend that the command succeeded!
                    char msg[32];
                    sprintf(msg, "State Changed to %s", g_pending_val == 1 ? "ON" : "OFF");
                    mqtt_send_command_response("relay_state", "success", msg);

                    // Disconnect cleanly so we can resume scanning for motion sensors
                    g_cmd_pending_control = false;
                    esp_ble_gattc_close(gattc_if, g_relay_conn_id);
                }
            }

        } else {
            ESP_LOGE(BLE_TAG, "❌ Write Failed! Status %d", p_data->write.status);
            if (g_cmd_pending_forget) {
                // Already forgotten + ack'd; we just couldn't switch it off. No failure ack.
                ESP_LOGW(BLE_TAG, "⚠️ Could not switch off forgotten relay (offline?).");
            } else {
                mqtt_send_command_response(g_cmd_pending_pair ? "pair" : "relay_state", "failed", "Write Error");
            }

            // Reset state and disconnect cleanly
            g_cmd_pending_pair = false;
            g_cmd_pending_control = false;
            g_cmd_pending_forget = false;
            esp_ble_gattc_close(gattc_if, g_relay_conn_id);
        }
        break;

    case ESP_GATTC_CLOSE_EVT:
        ESP_LOGI(BLE_TAG, "GATT Close Event.");
        break;

    case ESP_GATTC_DISCONNECT_EVT:
        g_is_relay_connected = false;
        g_relay_conn_id = 0;
        ESP_LOGI(BLE_TAG, "Disconnected from Relay.");

        // Resume Scan (Motion Detection)
        if (!g_waiting_for_scan_stop) {
             ESP_LOGI(BLE_TAG, "Resuming Motion Scan in 500ms...");
             vTaskDelay(pdMS_TO_TICKS(500)); 
             esp_ble_gap_start_scanning(0);
        }
        break;

    default: break;
    }
}

// --- MAIN DISPATCHERS ---

static void gatts_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param) {
    if (event == ESP_GATTS_REG_EVT) {
        if (param->reg.status == ESP_GATT_OK) gl_profile_tab[0].gatts_if = gatts_if;
    }
    if (gatts_if != ESP_GATT_IF_NONE && gatts_if == gl_profile_tab[0].gatts_if) {
        if (gl_profile_tab[0].gatts_cb) gl_profile_tab[0].gatts_cb(event, gatts_if, param);
    }
}

static void gattc_event_handler(esp_gattc_cb_event_t event, esp_gatt_if_t gattc_if, esp_ble_gattc_cb_param_t *param) {
    if (event == ESP_GATTC_REG_EVT) {
        if (param->reg.status == ESP_GATT_OK && param->reg.app_id == gl_client_tab[0].app_id) {
             gl_client_tab[0].gattc_if = gattc_if;
        }
    }
    if (gattc_if != ESP_GATT_IF_NONE && gattc_if == gl_client_tab[0].gattc_if) {
        if (gl_client_tab[0].gattc_cb) gl_client_tab[0].gattc_cb(event, gattc_if, param);
    }
}

void check_relay_online_status_task(void *param) {
    char status_msg[50];

    while (1) {
        int64_t current_time = esp_timer_get_time() / 1000;

        for (int i = 0; i < MAX_PAIRED_RELAYS; i++) {
            if (s_paired_relays[i].is_paired) {
                
                // Check if time elapsed > 60 seconds
                if ((current_time - s_paired_relays[i].last_seen_time) > RELAY_TIMEOUT_MS) {
                    
                    // Only trigger if it WAS online (so we don't spam loop)
                    if (s_paired_relays[i].is_online) {
                        s_paired_relays[i].is_online = false;
                        ESP_LOGW(BLE_TAG, "❌ Relay Went Offline: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(s_paired_relays[i].mac));
                        
                        // Notify Server
                        // sprintf(status_msg, "Device %02x%02x... Offline", s_paired_relays[i].mac[0], s_paired_relays[i].mac[1]);
                        mqtt_send_device_status(s_paired_relays[i].mac, "offline");
                    }
                }
            }
        }
        
        // Check every 5 seconds
        vTaskDelay(pdMS_TO_TICKS(5000));
    }
}

void ble_app_init(void) {
    esp_err_t ret;

    load_whitelist_from_nvs();

    esp_bt_controller_config_t bt_cfg = BT_CONTROLLER_INIT_CONFIG_DEFAULT();
    ret = esp_bt_controller_init(&bt_cfg);
    if (ret) { ESP_LOGE(BLE_TAG, "Controller init failed"); return; }
    ret = esp_bt_controller_enable(ESP_BT_MODE_BLE);
    if (ret) { ESP_LOGE(BLE_TAG, "Controller enable failed"); return; }
    ret = esp_bluedroid_init();
    if (ret) { ESP_LOGE(BLE_TAG, "Bluedroid init failed"); return; }
    ret = esp_bluedroid_enable();
    if (ret) { ESP_LOGE(BLE_TAG, "Bluedroid enable failed"); return; }

    ret = esp_ble_gap_register_callback(gap_event_handler);
    ret = esp_ble_gatts_register_callback(gatts_event_handler);
    ret = esp_ble_gattc_register_callback(gattc_event_handler);
    
    ret = esp_ble_gatts_app_register(PROFILE_APP_ID);   
    ret = esp_ble_gattc_app_register(PROFILE_RELAY_ID); 

    ret = esp_ble_gatt_set_local_mtu(500);

    xTaskCreate(check_relay_online_status_task, "relay_watchdog", 2048, NULL, 5, NULL);

    ESP_LOGI(BLE_TAG, "BLE Init Complete.");
}