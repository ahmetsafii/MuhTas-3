#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "esp_system.h"
#include "esp_log.h"
#include "nvs_flash.h"
#include "nvs.h"
#include "esp_bt.h"
#include "driver/gpio.h"
#include "esp_gap_ble_api.h"
#include "esp_gatts_api.h"
#include "esp_bt_defs.h"
#include "esp_bt_main.h"
#include "esp_bt_device.h"
#include "esp_gatt_common_api.h"
#include "esp_mac.h"
#include "sdkconfig.h"

// --- CONSTANTS ---
#define GATTS_TAG "RELAY_APP"
#define PROFILE_RELAY_APP_ID 0
#define RELAY_GPIO_PIN 6

// --- CUSTOM UUIDS ---
#define RELAY_SERVICE_UUID      0x00EE 
#define CHAR_UUID_AUTH          0xEE01 
#define CHAR_UUID_CONTROL       0xEE02 
#define CHAR_UUID_STATUS        0xEE03

// --- NVS KEYS ---
#define NVS_NAMESPACE "relay_nvs"
#define NVS_KEY_OWNED "is_owned"
#define NVS_KEY_MAC   "parent_mac"

// --- STATE VARIABLES ---
static uint8_t my_serial_number[6] = {0}; // This is our MAC
static uint8_t g_parent_mac[6] = {0};
static bool g_is_owned = false;
static uint16_t g_relay_service_handle = 0;
static uint16_t g_conn_id = 0xFFFF;

// Store connected device MAC
static uint8_t g_current_remote_bda[6] = {0};

static uint16_t handle_auth = 0;
static uint16_t handle_control = 0;
static uint16_t handle_status = 0;

static uint8_t g_relay_state = 1; // Default OFF (High or Low depending on relay)

// --- FUNCTION PROTOTYPES ---
static void gatts_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param);
static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param);
static void relay_load_nvs_state(void);
static void relay_save_nvs_state(void);
static void set_relay_state(uint8_t state);

// --- BLE CONFIG ---
struct gatts_profile_inst {
    esp_gatts_cb_t gatts_cb;
    uint16_t gatts_if;
    uint16_t app_id;
};

static struct gatts_profile_inst gl_profile_tab = {
    .gatts_cb = gatts_event_handler,
    .gatts_if = ESP_GATT_IF_NONE,
    .app_id = PROFILE_RELAY_APP_ID,
};

static esp_ble_adv_params_t adv_params = {
    .adv_int_min        = 0x20,
    .adv_int_max        = 0x40,
    .adv_type           = ADV_TYPE_IND,
    .own_addr_type      = BLE_ADDR_TYPE_PUBLIC, // Will match your factory MAC
    .channel_map        = ADV_CHNL_ALL,
    .adv_filter_policy  = ADV_FILTER_ALLOW_SCAN_ANY_CON_ANY,
};

static esp_ble_adv_data_t adv_data = {
    .set_scan_rsp = false,
    .include_name = true,
    .include_txpower = true,
    .flag = (ESP_BLE_ADV_FLAG_GEN_DISC | ESP_BLE_ADV_FLAG_BREDR_NOT_SPT),
};

// --- HARDWARE FUNCTIONS ---
static void set_relay_state(uint8_t state) {
    g_relay_state = state;
    // Assuming Active HIGH relay (1 = ON). Flip if Active LOW.
    gpio_set_level(RELAY_GPIO_PIN, g_relay_state);
    ESP_LOGI(GATTS_TAG, "💡 Relay Switched: %s", g_relay_state == 1 ? "ON" : "OFF");

    // Notify Hub if connected
    if (g_conn_id != 0xFFFF && handle_status != 0) {
        esp_ble_gatts_send_indicate(gl_profile_tab.gatts_if, g_conn_id, handle_status, 1, &g_relay_state, false);
    }
}

// --- GAP HANDLER (Advertising & Security) ---
static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param) {
    switch (event) {
    case ESP_GAP_BLE_ADV_DATA_SET_COMPLETE_EVT:
        esp_ble_gap_start_advertising(&adv_params);
        break;

    case ESP_GAP_BLE_ADV_START_COMPLETE_EVT:
        if (param->adv_start_cmpl.status != ESP_BT_STATUS_SUCCESS) {
            ESP_LOGE(GATTS_TAG, "Advertising start failed");
        } else {
            ESP_LOGI(GATTS_TAG, "Advertising started. Mode: %s", g_is_owned ? "LOCKED (Owned)" : "OPEN (Factory)");
        }
        break;

    case ESP_GAP_BLE_SEC_REQ_EVT:
        // Accept security requests (bonding)
        esp_ble_gap_security_rsp(param->ble_security.ble_req.bd_addr, true);
        break;

    default: break;
    }
}

// --- GATTS HANDLER (Connection & Data) ---
static void gatts_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param) {
    
    // 1. Handle Registration separately
    if (event == ESP_GATTS_REG_EVT) {
        if (param->reg.status == ESP_GATT_OK) {
            gl_profile_tab.gatts_if = gatts_if;
            
            // Set Name
            esp_ble_gap_set_device_name("ENGSDG_RELAY");
            esp_ble_gap_config_adv_data(&adv_data);

            // Create Service
            esp_gatt_srvc_id_t service_id;
            service_id.is_primary = true;
            service_id.id.inst_id = 0x00;
            service_id.id.uuid.len = ESP_UUID_LEN_16;
            service_id.id.uuid.uuid.uuid16 = RELAY_SERVICE_UUID;
            esp_ble_gatts_create_service(gatts_if, &service_id, 16);
        }
        return;
    }

    // 2. Filter invalid interfaces
    if (gatts_if != ESP_GATT_IF_NONE && gatts_if != gl_profile_tab.gatts_if) return;

    switch (event) {
    case ESP_GATTS_CREATE_EVT:
        g_relay_service_handle = param->create.service_handle;
        
        // Add Auth Char (Write Only)
        esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16;
        u.uuid.uuid16 = CHAR_UUID_AUTH;
        esp_ble_gatts_add_char(g_relay_service_handle, &u,
                               ESP_GATT_PERM_WRITE, 
                               ESP_GATT_CHAR_PROP_BIT_WRITE, NULL, NULL);
        break;

    case ESP_GATTS_ADD_CHAR_EVT:
        if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_AUTH) {
            handle_auth = param->add_char.attr_handle;
            
            // Add Control Char (Write Only)
            esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16; u.uuid.uuid16 = CHAR_UUID_CONTROL;
            esp_ble_gatts_add_char(g_relay_service_handle, &u,
                                   ESP_GATT_PERM_WRITE, ESP_GATT_CHAR_PROP_BIT_WRITE, NULL, NULL);
        }
        else if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_CONTROL) {
            handle_control = param->add_char.attr_handle;
            
            // Add Status Char (Read + Notify)
            esp_bt_uuid_t u; u.len = ESP_UUID_LEN_16; u.uuid.uuid16 = CHAR_UUID_STATUS;
            esp_ble_gatts_add_char(g_relay_service_handle, &u,
                                   ESP_GATT_PERM_READ, 
                                   ESP_GATT_CHAR_PROP_BIT_READ | ESP_GATT_CHAR_PROP_BIT_NOTIFY, NULL, NULL);
        }
        else if (param->add_char.char_uuid.uuid.uuid16 == CHAR_UUID_STATUS) {
            handle_status = param->add_char.attr_handle;
            esp_ble_gatts_start_service(g_relay_service_handle);
        }
        break;

    case ESP_GATTS_CONNECT_EVT:
        g_conn_id = param->connect.conn_id;
        memcpy(g_current_remote_bda, param->connect.remote_bda, 6);
        ESP_LOGI(GATTS_TAG, "🔗 Device Connected: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_current_remote_bda));
        break;

    case ESP_GATTS_DISCONNECT_EVT:
        ESP_LOGI(GATTS_TAG, "🔌 Disconnected. Restarting Advertising...");
        g_conn_id = 0xFFFF;
        esp_ble_gap_start_advertising(&adv_params);
        break;

    case ESP_GATTS_WRITE_EVT:
        if (!param->write.is_prep) {
            
            // --- AUTH LOGIC ---
            if (param->write.handle == handle_auth) {
                // To Pair: Must not be owned yet, and data must match MY serial
                if (!g_is_owned) {
                    if (param->write.len == 6 && memcmp(param->write.value, my_serial_number, 6) == 0) {
                        g_is_owned = true;
                        memcpy(g_parent_mac, g_current_remote_bda, 6);
                        relay_save_nvs_state();
                        ESP_LOGW(GATTS_TAG, "✅ PAIR SUCCESS! Claimed by: " ESP_BD_ADDR_STR, ESP_BD_ADDR_HEX(g_parent_mac));
                    } else {
                        ESP_LOGE(GATTS_TAG, "❌ PAIR FAILED: Wrong Serial or Length");
                    }
                } else {
                    ESP_LOGW(GATTS_TAG, "⚠️ Already Owned. Auth ignored.");
                }
            } 
            
            // --- CONTROL LOGIC ---
            else if (param->write.handle == handle_control) {
                // Only allow control if OWNED and MAC matches Owner
                bool is_owner_connected = (memcmp(g_current_remote_bda, g_parent_mac, 6) == 0);
                
                if (g_is_owned && is_owner_connected) {
                    if (param->write.len == 1) {
                        set_relay_state(param->write.value[0]);
                    }
                } else {
                    ESP_LOGE(GATTS_TAG, "⛔ Unauthorized Control Attempt!");
                }
            }
        }
        
        // Always respond
        if (param->write.need_rsp) {
            esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, ESP_GATT_OK, NULL);
        }
        break;

    default: break;
    }
}

// --- NVS HELPERS ---
static void relay_load_nvs_state(void) {
    nvs_handle_t my_handle;
    esp_err_t err = nvs_open(NVS_NAMESPACE, NVS_READWRITE, &my_handle);
    if (err != ESP_OK) return;

    uint8_t owned_u8 = 0;
    err = nvs_get_u8(my_handle, NVS_KEY_OWNED, &owned_u8);
    g_is_owned = (owned_u8 == 1);
    
    size_t len = 6;
    err = nvs_get_blob(my_handle, NVS_KEY_MAC, g_parent_mac, &len);
    if (err != ESP_OK) memset(g_parent_mac, 0, 6);

    nvs_close(my_handle);
}

static void relay_save_nvs_state(void) {
    nvs_handle_t my_handle;
    esp_err_t err = nvs_open(NVS_NAMESPACE, NVS_READWRITE, &my_handle);
    if (err != ESP_OK) return;
    
    nvs_set_u8(my_handle, NVS_KEY_OWNED, g_is_owned ? 1 : 0);
    nvs_set_blob(my_handle, NVS_KEY_MAC, g_parent_mac, 6);
    nvs_commit(my_handle);
    nvs_close(my_handle);
}

// --- MAIN ---
void app_main(void)
{
    // 1. Initialize Flash
    esp_err_t ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);
    
    // 2. Load Saved State (Is it already owned?)
    relay_load_nvs_state();

    // 3. Get Our Serial Number (MAC)
    ret = esp_read_mac(my_serial_number, ESP_MAC_BT);
    ESP_ERROR_CHECK(ret);
    
    // 4. PRINT SERIAL TO TERMINAL (Use this for your Hub pairing!)
    ESP_LOGE(GATTS_TAG, "==========================================");
    ESP_LOGE(GATTS_TAG, "📢 MY SERIAL: %02X%02X%02X%02X%02X%02X", 
             my_serial_number[0], my_serial_number[1], my_serial_number[2], 
             my_serial_number[3], my_serial_number[4], my_serial_number[5]);
    ESP_LOGE(GATTS_TAG, "==========================================");

    // 5. Setup GPIO
    gpio_reset_pin(RELAY_GPIO_PIN);
    gpio_set_direction(RELAY_GPIO_PIN, GPIO_MODE_OUTPUT);
    gpio_set_level(RELAY_GPIO_PIN, g_relay_state); 

    // 6. Init Bluetooth
    esp_bt_controller_config_t bt_cfg = BT_CONTROLLER_INIT_CONFIG_DEFAULT();
    ESP_ERROR_CHECK(esp_bt_controller_init(&bt_cfg));
    ESP_ERROR_CHECK(esp_bt_controller_enable(ESP_BT_MODE_BLE));
    ESP_ERROR_CHECK(esp_bluedroid_init());
    ESP_ERROR_CHECK(esp_bluedroid_enable());
    
    // 7. Register Callbacks
    ret = esp_ble_gap_register_callback(gap_event_handler);
    ret = esp_ble_gatts_register_callback(gatts_event_handler);
    ret = esp_ble_gatts_app_register(PROFILE_RELAY_APP_ID); 
    
    ESP_LOGI(GATTS_TAG, "Relay System Started.");
}