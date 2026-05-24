#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <inttypes.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "freertos/event_groups.h"
#include "esp_system.h"
#include "esp_log.h"
#include "nvs_flash.h"
#include "esp_bt.h"
#include "driver/gpio.h"
#include "driver/uart.h"

#include "esp_gap_ble_api.h"
#include "esp_gatts_api.h"
#include "esp_bt_defs.h"
#include "esp_bt_main.h"
#include "esp_bt_device.h"
#include "esp_gatt_common_api.h"
#include "esp_mac.h"
#include "sdkconfig.h"
#include "mbedtls/aes.h"

#include "m90e26.h"

// --- M90E26 UART TEST CONFIGURATION ---
// Change these pins to match your physical wiring on the ESP32-C6
#define M90E26_UART_PORT_NUM  UART_NUM_1
#define M90E26_TX_PIN         11 
#define M90E26_RX_PIN         10 
#define M90E26_BAUD_RATE      9600

#define M90E26_TAG "M90E26_TEST"


#define RELAY_GPIO_PIN 6

#define GATTS_TAG "ESP_RELAY_SERVER"

static void gatts_profile_a_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param);

#define GATTS_SERVICE_UUID_TEST_A   0x1234
#define GATTS_CHAR_UUID_COMMAND     0x5678  // Characteristic for receiving commands
#define GATTS_CHAR_UUID_AUTH        0x5679  // Characteristic for authentication
#define GATTS_DESCR_UUID_TEST_A     0x3333
#define GATTS_NUM_HANDLE_TEST_A     6       // Service + Cmd_Char + Cmd_Val + Cmd_Desc + Auth_Char + Auth_Val

static char test_device_name[ESP_BLE_ADV_NAME_LEN_MAX] = "RLY";

#define GATTS_DEMO_CHAR_VAL_LEN_MAX 0x40
#define PREPARE_BUF_MAX_SIZE 1024

static uint8_t my_serial_number[6]; // Will store the device's MAC address

static uint8_t char1_str[] = {0x11,0x22,0x33}; // Default value for command char
static uint16_t descr_value = 0x0;
static uint16_t local_mtu = 23;

// Example data for read requests (if you re-enable read property)
static uint8_t char_value_read[CONFIG_EXAMPLE_CHAR_READ_DATA_LEN] = {0xDE,0xED,0xBE,0xEF};

static esp_gatt_char_prop_t a_property = 0;

static esp_attr_value_t gatts_demo_char1_val =
{
    .attr_max_len = GATTS_DEMO_CHAR_VAL_LEN_MAX,
    .attr_len     = sizeof(char1_str),
    .attr_value   = char1_str,
};

static uint8_t adv_config_done = 0;
#define adv_config_flag      (1 << 0)
#define scan_rsp_config_flag (1 << 1)


static uint8_t adv_service_uuid128[32] = {
    /* LSB <--------------------------------------------------------------------------------> MSB */
    //first uuid, 16bit, [12],[13] is the value
    0xfb, 0x34, 0x9b, 0x5f, 0x80, 0x00, 0x00, 0x80, 0x00, 0x10, 0x00, 0x00, 0xEE, 0x00, 0x00, 0x00,
    //second uuid, 32bit, [12], [13], [14], [15] is the value
    0xfb, 0x34, 0x9b, 0x5f, 0x80, 0x00, 0x00, 0x80, 0x00, 0x10, 0x00, 0x00, 0xFF, 0x00, 0x00, 0x00,
};


static esp_ble_adv_data_t adv_data = {
    .set_scan_rsp = false,
    .include_name = true,
    .include_txpower = false,
    .min_interval = 0x0006, //slave connection min interval, Time = min_interval * 1.25 msec
    .max_interval = 0x0010, //slave connection max interval, Time = max_interval * 1.25 msec
    .appearance = 0x00,
    .manufacturer_len = 0,
    .p_manufacturer_data =  NULL,
    .service_data_len = 0,
    .p_service_data = NULL,
    .service_uuid_len = sizeof(adv_service_uuid128),
    .p_service_uuid = adv_service_uuid128,
    .flag = (ESP_BLE_ADV_FLAG_GEN_DISC | ESP_BLE_ADV_FLAG_BREDR_NOT_SPT),
};
// scan response data
static esp_ble_adv_data_t scan_rsp_data = {
    .set_scan_rsp = true,
    .include_name = true,
    .include_txpower = true,
    .appearance = 0x00,
    .manufacturer_len = 0,
    .p_manufacturer_data =  NULL,
    .service_data_len = 0,
    .p_service_data = NULL,
    .service_uuid_len = sizeof(adv_service_uuid128),
    .p_service_uuid = adv_service_uuid128,
    .flag = (ESP_BLE_ADV_FLAG_GEN_DISC | ESP_BLE_ADV_FLAG_BREDR_NOT_SPT),
};


static esp_ble_adv_params_t adv_params = {
    .adv_int_min        = 0x20,
    .adv_int_max        = 0x40,
    .adv_type           = ADV_TYPE_IND,
    .own_addr_type      = BLE_ADDR_TYPE_PUBLIC,
    .channel_map        = ADV_CHNL_ALL,
    .adv_filter_policy = ADV_FILTER_ALLOW_SCAN_ANY_CON_ANY,
};

#define PROFILE_NUM 1
#define PROFILE_A_APP_ID 0

struct gatts_profile_inst {
    esp_gatts_cb_t gatts_cb;
    uint16_t gatts_if;
    uint16_t app_id;
    uint16_t conn_id;
    uint16_t service_handle;
    esp_gatt_srvc_id_t service_id;
    uint16_t char_handle;
    esp_bt_uuid_t char_uuid;
    uint16_t auth_char_handle;
    esp_bt_uuid_t auth_char_uuid;
    esp_gatt_perm_t perm;
    esp_gatt_char_prop_t property;
    uint16_t descr_handle;
    esp_bt_uuid_t descr_uuid;
    bool is_authenticated;
};

/* One gatt-based profile one app_id and one gatts_if, this array will store the gatts_if returned by ESP_GATTS_REG_EVT */
static struct gatts_profile_inst gl_profile_tab[PROFILE_NUM] = {
    [PROFILE_A_APP_ID] = {
        .gatts_cb = gatts_profile_a_event_handler,
        .gatts_if = ESP_GATT_IF_NONE,
        .is_authenticated = false,
    },
};

typedef struct {
    uint8_t                 *prepare_buf;
    int                     prepare_len;
} prepare_type_env_t;

static prepare_type_env_t a_prepare_write_env;

void example_write_event_env(esp_gatt_if_t gatts_if, prepare_type_env_t *prepare_write_env, esp_ble_gatts_cb_param_t *param);
void example_exec_write_event_env(prepare_type_env_t *prepare_write_env, esp_ble_gatts_cb_param_t *param);

static void gap_event_handler(esp_gap_ble_cb_event_t event, esp_ble_gap_cb_param_t *param)
{
    switch (event) {
    case ESP_GAP_BLE_ADV_DATA_SET_COMPLETE_EVT:
        adv_config_done &= (~adv_config_flag);
        if (adv_config_done == 0){
            esp_ble_gap_start_advertising(&adv_params);
        }
        break;
    case ESP_GAP_BLE_SCAN_RSP_DATA_SET_COMPLETE_EVT:
        adv_config_done &= (~scan_rsp_config_flag);
        if (adv_config_done == 0){
            esp_ble_gap_start_advertising(&adv_params);
            adv_config_done = 0xFF;
        }
        break;
    case ESP_GAP_BLE_ADV_START_COMPLETE_EVT:
        //advertising start complete event to indicate advertising start successfully or failed
        if (param->adv_start_cmpl.status != ESP_BT_STATUS_SUCCESS) {
            ESP_LOGE(GATTS_TAG, "Advertising start failed, status %d", param->adv_start_cmpl.status);
            break;
        }
        ESP_LOGI(GATTS_TAG, "Advertising start successfully");
        break;
    case ESP_GAP_BLE_ADV_STOP_COMPLETE_EVT:
        if (param->adv_start_cmpl.status != ESP_BT_STATUS_SUCCESS) {
            ESP_LOGE(GATTS_TAG, "Advertising stop failed, status %d", param->adv_stop_cmpl.status);
            break;
        }
        ESP_LOGI(GATTS_TAG, "Advertising stop successfully");
        break;
    case ESP_GAP_BLE_UPDATE_CONN_PARAMS_EVT:
         ESP_LOGI(GATTS_TAG, "Connection params update, status %d, conn_int %d, latency %d, timeout %d",
                  param->update_conn_params.status,
                  param->update_conn_params.conn_int,
                  param->update_conn_params.latency,
                  param->update_conn_params.timeout);
        break;
    case ESP_GAP_BLE_SET_PKT_LENGTH_COMPLETE_EVT:
        ESP_LOGI(GATTS_TAG, "Packet length update, status %d, rx %d, tx %d",
                  param->pkt_data_length_cmpl.status,
                  param->pkt_data_length_cmpl.params.rx_len,
                  param->pkt_data_length_cmpl.params.tx_len);
        break;
    default:
        break;
    }
}

void example_write_event_env(esp_gatt_if_t gatts_if, prepare_type_env_t *prepare_write_env, esp_ble_gatts_cb_param_t *param){
    esp_gatt_status_t status = ESP_GATT_OK;
    if (param->write.need_rsp){
        if (param->write.is_prep) {
            if (param->write.offset > PREPARE_BUF_MAX_SIZE) {
                status = ESP_GATT_INVALID_OFFSET;
            } else if ((param->write.offset + param->write.len) > PREPARE_BUF_MAX_SIZE) {
                status = ESP_GATT_INVALID_ATTR_LEN;
            }
            if (status == ESP_GATT_OK && prepare_write_env->prepare_buf == NULL) {
                prepare_write_env->prepare_buf = (uint8_t *)malloc(PREPARE_BUF_MAX_SIZE*sizeof(uint8_t));
                prepare_write_env->prepare_len = 0;
                if (prepare_write_env->prepare_buf == NULL) {
                    ESP_LOGE(GATTS_TAG, "Gatt_server prep no mem");
                    status = ESP_GATT_NO_RESOURCES;
                }
            }

            esp_gatt_rsp_t *gatt_rsp = (esp_gatt_rsp_t *)malloc(sizeof(esp_gatt_rsp_t));
            if (gatt_rsp) {
                gatt_rsp->attr_value.len = param->write.len;
                gatt_rsp->attr_value.handle = param->write.handle;
                gatt_rsp->attr_value.offset = param->write.offset;
                gatt_rsp->attr_value.auth_req = ESP_GATT_AUTH_REQ_NONE;
                memcpy(gatt_rsp->attr_value.value, param->write.value, param->write.len);
                esp_err_t response_err = esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, status, gatt_rsp);
                if (response_err != ESP_OK){
                    ESP_LOGE(GATTS_TAG, "Send response error\n");
                }
                free(gatt_rsp);
            } else {
                ESP_LOGE(GATTS_TAG, "malloc failed, no resource to send response error\n");
                status = ESP_GATT_NO_RESOURCES;
            }
            if (status != ESP_GATT_OK){
                return;
            }
            memcpy(prepare_write_env->prepare_buf + param->write.offset,
                   param->write.value,
                   param->write.len);
            prepare_write_env->prepare_len += param->write.len;

        }else{
            esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, status, NULL);
        }
    }
}

void example_exec_write_event_env(prepare_type_env_t *prepare_write_env, esp_ble_gatts_cb_param_t *param){
    if (param->exec_write.exec_write_flag == ESP_GATT_PREP_WRITE_EXEC){
        ESP_LOGI(GATTS_TAG, "Executing prepared write, len %d", prepare_write_env->prepare_len);
        ESP_LOG_BUFFER_HEX(GATTS_TAG, prepare_write_env->prepare_buf, prepare_write_env->prepare_len);
    }else{
        ESP_LOGI(GATTS_TAG,"Prepare write cancel");
    }
    if (prepare_write_env->prepare_buf) {
        free(prepare_write_env->prepare_buf);
        prepare_write_env->prepare_buf = NULL;
    }
    prepare_write_env->prepare_len = 0;
}

static void gatts_profile_a_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param) {
    switch (event) {
    case ESP_GATTS_REG_EVT:
        ESP_LOGI(GATTS_TAG, "GATT server register, status %d, app_id %d, gatts_if %d", param->reg.status, param->reg.app_id, gatts_if);
        gl_profile_tab[PROFILE_A_APP_ID].service_id.is_primary = true;
        gl_profile_tab[PROFILE_A_APP_ID].service_id.id.inst_id = 0x00;
        gl_profile_tab[PROFILE_A_APP_ID].service_id.id.uuid.len = ESP_UUID_LEN_16;
        gl_profile_tab[PROFILE_A_APP_ID].service_id.id.uuid.uuid.uuid16 = GATTS_SERVICE_UUID_TEST_A;

        esp_err_t set_dev_name_ret = esp_ble_gap_set_device_name(test_device_name);
        if (set_dev_name_ret){
            ESP_LOGE(GATTS_TAG, "set device name failed, error code = %x", set_dev_name_ret);
        }
        esp_err_t ret = esp_ble_gap_config_adv_data(&adv_data);
        if (ret){
            ESP_LOGE(GATTS_TAG, "config adv data failed, error code = %x", ret);
        }
        adv_config_done |= adv_config_flag;
        //config scan response data
        ret = esp_ble_gap_config_adv_data(&scan_rsp_data);
        if (ret){
            ESP_LOGE(GATTS_TAG, "config scan response data failed, error code = %x", ret);
        }
        adv_config_done |= scan_rsp_config_flag;

        esp_ble_gatts_create_service(gatts_if, &gl_profile_tab[PROFILE_A_APP_ID].service_id, GATTS_NUM_HANDLE_TEST_A);
        break;
    case ESP_GATTS_READ_EVT: {
        ESP_LOGI(GATTS_TAG,
                    "Characteristic read request: conn_id=%d, trans_id=%" PRIu32 ", handle=%d, is_long=%d, offset=%d, need_rsp=%d",
                    param->read.conn_id, param->read.trans_id, param->read.handle,
                    param->read.is_long, param->read.offset, param->read.need_rsp);

        if (!param->read.need_rsp) {
            return;
        }

        esp_gatt_rsp_t rsp;
        memset(&rsp, 0, sizeof(esp_gatt_rsp_t));
        rsp.attr_value.handle = param->read.handle;

        // Handle descriptor read request
        if (param->read.handle == gl_profile_tab[PROFILE_A_APP_ID].descr_handle) {
            memcpy(rsp.attr_value.value, &descr_value, 2);
            rsp.attr_value.len = 2;
            esp_ble_gatts_send_response(gatts_if, param->read.conn_id, param->read.trans_id, ESP_GATT_OK, &rsp);
            return;
        }

        // Handle characteristic read request
        if (param->read.handle == gl_profile_tab[PROFILE_A_APP_ID].char_handle) {
            uint16_t offset = param->read.offset;

            if (param->read.is_long && offset > CONFIG_EXAMPLE_CHAR_READ_DATA_LEN) {
                ESP_LOGW(GATTS_TAG, "Read offset (%d) out of range (0-%d)", offset, CONFIG_EXAMPLE_CHAR_READ_DATA_LEN);
                rsp.attr_value.len = 0;
                esp_ble_gatts_send_response(gatts_if, param->read.conn_id, param->read.trans_id, ESP_GATT_INVALID_OFFSET, &rsp);
                return;
            }

            uint16_t mtu_size = local_mtu - 1;  // ATT header (1 byte)
            uint16_t send_len = (CONFIG_EXAMPLE_CHAR_READ_DATA_LEN - offset > mtu_size) ? mtu_size : (CONFIG_EXAMPLE_CHAR_READ_DATA_LEN - offset);

            memcpy(rsp.attr_value.value, &char_value_read[offset], send_len);
            rsp.attr_value.len = send_len;

            esp_err_t err = esp_ble_gatts_send_response(gatts_if, param->read.conn_id, param->read.trans_id, ESP_GATT_OK, &rsp);
            if (err != ESP_OK) {
                ESP_LOGE(GATTS_TAG, "Failed to send response: %s", esp_err_to_name(err));
            }
        }
        break;
    }
    case ESP_GATTS_WRITE_EVT: {
        ESP_LOGI(GATTS_TAG, "Characteristic write, conn_id %d, trans_id %" PRIu32 ", handle %d",
                 param->write.conn_id, param->write.trans_id, param->write.handle);

        // 1. Is this a write to the AUTH characteristic?
        if (param->write.handle == gl_profile_tab[PROFILE_A_APP_ID].auth_char_handle) {
            esp_gatt_status_t status = ESP_GATT_OK;

            if (param->write.len != 6) {
                ESP_LOGE(GATTS_TAG, "Auth write failed: invalid length. Expected 6, got %d", param->write.len);
                status = ESP_GATT_INVALID_ATTR_LEN;
            }
            else if (memcmp(param->write.value, my_serial_number, 6) == 0) {
                ESP_LOGI(GATTS_TAG, "AUTHENTICATION SUCCESS for conn_id %d", param->write.conn_id);
                gl_profile_tab[PROFILE_A_APP_ID].is_authenticated = true;
                status = ESP_GATT_OK;
            } else {
                ESP_LOGW(GATTS_TAG, "AUTHENTICATION FAILED for conn_id %d", param->write.conn_id);
                ESP_LOG_BUFFER_HEX(GATTS_TAG, param->write.value, param->write.len);
                gl_profile_tab[PROFILE_A_APP_ID].is_authenticated = false;
                status = ESP_GATT_AUTH_FAIL;
            }

            if (param->write.need_rsp) {
                esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, status, NULL);
            }
            break;
        }

        // 2. Is this a write to the COMMAND characteristic?
        if (param->write.handle == gl_profile_tab[PROFILE_A_APP_ID].char_handle) {
            if (!gl_profile_tab[PROFILE_A_APP_ID].is_authenticated) {
                ESP_LOGE(GATTS_TAG, "Command write on handle %d REJECTED: Not authenticated.", param->write.handle);
                if (param->write.need_rsp) {
                    esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, ESP_GATT_WRITE_NOT_PERMIT, NULL);
                }
                break;
            }

            // --- IF WE ARE HERE, WE ARE AUTHENTICATED ---
            ESP_LOGI(GATTS_TAG, "Authenticated command received:");
            
            // --- IF WE ARE HERE, WE ARE AUTHENTICATED ---
            ESP_LOGI(GATTS_TAG, "Authenticated command received:");
            
            // --- RELAY CONTROL LOGIC ---
            // Check that we received at least 1 byte
            if (param->write.len > 0) {
                // Get the first byte of the command
                uint8_t command = param->write.value[0]; 

                if (command == 0x01) {
                    // 0x01 = RELAY ON
                    ESP_LOGI(GATTS_TAG, "Command: RELAY ON (GPIO %d LOW)", RELAY_GPIO_PIN);
                    gpio_set_level(RELAY_GPIO_PIN, 0); // Set LOW to turn relay ON
                } else if (command == 0x00) {
                    // 0x00 = RELAY OFF
                    ESP_LOGI(GATTS_TAG, "Command: RELAY OFF (GPIO %d HIGH)", RELAY_GPIO_PIN);
                    gpio_set_level(RELAY_GPIO_PIN, 1); // Set HIGH to turn relay OFF
                } else {
                    ESP_LOGW(GATTS_TAG, "Unknown command: 0x%02x", command);
                }
            } else {
                ESP_LOGW(GATTS_TAG, "Authenticated write received with 0 length");
            }
            // --- END OF RELAY CONTROL LOGIC ---
        }

        // 3. Is this a write to the DESCRIPTOR (for notifications)?
        if (gl_profile_tab[PROFILE_A_APP_ID].descr_handle == param->write.handle && !param->write.is_prep) {
            ESP_LOGI(GATTS_TAG, "Descriptor write (notifications), allowing.");
            if (param->write.len == 2) {
                descr_value = param->write.value[1]<<8 | param->write.value[0];
                if (descr_value == 0x0001){
                    if (a_property & ESP_GATT_CHAR_PROP_BIT_NOTIFY){
                        ESP_LOGI(GATTS_TAG, "Notification enable");
                        uint8_t notify_data[15];
                        for (int i = 0; i < sizeof(notify_data); ++i) {
                            notify_data[i] = i%0xff;
                        }
                        esp_ble_gatts_send_indicate(gatts_if, param->write.conn_id, gl_profile_tab[PROFILE_A_APP_ID].char_handle,
                                                sizeof(notify_data), notify_data, false);
                    }
                } else if (descr_value == 0x0002){
                    if (a_property & ESP_GATT_CHAR_PROP_BIT_INDICATE){
                        ESP_LOGI(GATTS_TAG, "Indication enable");
                        uint8_t indicate_data[15];
                        for (int i = 0; i < sizeof(indicate_data); ++i) {
                            indicate_data[i] = i%0xff;
                        }
                        esp_ble_gatts_send_indicate(gatts_if, param->write.conn_id, gl_profile_tab[PROFILE_A_APP_ID].char_handle,
                                                sizeof(indicate_data), indicate_data, true);
                    }
                } else if (descr_value == 0x0000){
                    ESP_LOGI(GATTS_TAG, "Notification/Indication disable");
                } else {
                    ESP_LOGE(GATTS_TAG, "Unknown descriptor value");
                    ESP_LOG_BUFFER_HEX(GATTS_TAG, param->write.value, param->write.len);
                }
            }
        }

        // This handles prepared writes
        example_write_event_env(gatts_if, &a_prepare_write_env, param);
        break;
    }
    case ESP_GATTS_EXEC_WRITE_EVT:
        ESP_LOGI(GATTS_TAG,"Execute write");
        esp_ble_gatts_send_response(gatts_if, param->write.conn_id, param->write.trans_id, ESP_GATT_OK, NULL);
        example_exec_write_event_env(&a_prepare_write_env, param);
        break;
    case ESP_GATTS_MTU_EVT:
        ESP_LOGI(GATTS_TAG, "MTU exchange, MTU %d", param->mtu.mtu);
        local_mtu = param->mtu.mtu;
        break;
    case ESP_GATTS_UNREG_EVT:
        break;
    case ESP_GATTS_CREATE_EVT:
        ESP_LOGI(GATTS_TAG, "Service create, status %d, service_handle %d", param->create.status, param->create.service_handle);
        gl_profile_tab[PROFILE_A_APP_ID].service_handle = param->create.service_handle;
        gl_profile_tab[PROFILE_A_APP_ID].char_uuid.len = ESP_UUID_LEN_16;
        gl_profile_tab[PROFILE_A_APP_ID].char_uuid.uuid.uuid16 = GATTS_CHAR_UUID_COMMAND;

        esp_ble_gatts_start_service(gl_profile_tab[PROFILE_A_APP_ID].service_handle);
        a_property = ESP_GATT_CHAR_PROP_BIT_READ | ESP_GATT_CHAR_PROP_BIT_WRITE | ESP_GATT_CHAR_PROP_BIT_NOTIFY;
        esp_err_t add_char_ret = esp_ble_gatts_add_char(gl_profile_tab[PROFILE_A_APP_ID].service_handle, &gl_profile_tab[PROFILE_A_APP_ID].char_uuid,
                                                        ESP_GATT_PERM_READ | ESP_GATT_PERM_WRITE,
                                                        a_property,
                                                        &gatts_demo_char1_val, NULL);
        if (add_char_ret){
            ESP_LOGE(GATTS_TAG, "add char failed, error code =%x",add_char_ret);
        }
        break;
    case ESP_GATTS_ADD_INCL_SRVC_EVT:
        break;
    case ESP_GATTS_ADD_CHAR_EVT: {
        ESP_LOGI(GATTS_TAG, "Characteristic add, status %d, attr_handle %d, service_handle %d",
                param->add_char.status, param->add_char.attr_handle, param->add_char.service_handle);

        if (param->add_char.char_uuid.uuid.uuid16 == GATTS_CHAR_UUID_COMMAND) {
            ESP_LOGI(GATTS_TAG, "Command characteristic added");
            gl_profile_tab[PROFILE_A_APP_ID].char_handle = param->add_char.attr_handle;
            gl_profile_tab[PROFILE_A_APP_ID].descr_uuid.len = ESP_UUID_LEN_16;
            gl_profile_tab[PROFILE_A_APP_ID].descr_uuid.uuid.uuid16 = ESP_GATT_UUID_CHAR_CLIENT_CONFIG;

            esp_err_t add_descr_ret = esp_ble_gatts_add_char_descr(gl_profile_tab[PROFILE_A_APP_ID].service_handle, &gl_profile_tab[PROFILE_A_APP_ID].descr_uuid,
                                                                    ESP_GATT_PERM_READ | ESP_GATT_PERM_WRITE, NULL, NULL);
            if (add_descr_ret){
                ESP_LOGE(GATTS_TAG, "add char descr failed, error code =%x", add_descr_ret);
            }
        }
        else if (param->add_char.char_uuid.uuid.uuid16 == GATTS_CHAR_UUID_AUTH) {
            ESP_LOGI(GATTS_TAG, "Auth characteristic added");
            gl_profile_tab[PROFILE_A_APP_ID].auth_char_handle = param->add_char.attr_handle;
        }
        break;
    }
    case ESP_GATTS_ADD_CHAR_DESCR_EVT:
        gl_profile_tab[PROFILE_A_APP_ID].descr_handle = param->add_char_descr.attr_handle;
        ESP_LOGI(GATTS_TAG, "Descriptor add, status %d, attr_handle %d, service_handle %d",
                 param->add_char_descr.status, param->add_char_descr.attr_handle, param->add_char_descr.service_handle);

        // The command char's descriptor is added, so NOW we add the auth char
        ESP_LOGI(GATTS_TAG, "Adding Auth Characteristic...");
        gl_profile_tab[PROFILE_A_APP_ID].auth_char_uuid.len = ESP_UUID_LEN_16;
        gl_profile_tab[PROFILE_A_APP_ID].auth_char_uuid.uuid.uuid16 = GATTS_CHAR_UUID_AUTH;

        esp_ble_gatts_add_char(gl_profile_tab[PROFILE_A_APP_ID].service_handle,
                               &gl_profile_tab[PROFILE_A_APP_ID].auth_char_uuid,
                               ESP_GATT_PERM_WRITE, // Only needs write permission
                               ESP_GATT_CHAR_PROP_BIT_WRITE,
                               NULL, NULL);
        break;
    case ESP_GATTS_DELETE_EVT:
        break;
    case ESP_GATTS_START_EVT:
        ESP_LOGI(GATTS_TAG, "Service start, status %d, service_handle %d",
                 param->start.status, param->start.service_handle);
        break;
    case ESP_GATTS_STOP_EVT:
        break;
    case ESP_GATTS_CONNECT_EVT: {
        esp_ble_conn_update_params_t conn_params = {0};
        memcpy(conn_params.bda, param->connect.remote_bda, sizeof(esp_bd_addr_t));
        conn_params.latency = 0;
        conn_params.max_int = 0x20;    // max_int = 0x20*1.25ms = 40ms
        conn_params.min_int = 0x10;    // min_int = 0x10*1.25ms = 20ms
        conn_params.timeout = 400;    // timeout = 400*10ms = 4000ms
        ESP_LOGI(GATTS_TAG, "Connected, conn_id %u, remote "ESP_BD_ADDR_STR"",
                 param->connect.conn_id, ESP_BD_ADDR_HEX(param->connect.remote_bda));
        gl_profile_tab[PROFILE_A_APP_ID].conn_id = param->connect.conn_id;
        gl_profile_tab[PROFILE_A_APP_ID].is_authenticated = false; // Reset auth on new connection
        
        esp_ble_gap_update_conn_params(&conn_params);
        break;
    }
    case ESP_GATTS_DISCONNECT_EVT:
        ESP_LOGI(GATTS_TAG, "Disconnected, remote "ESP_BD_ADDR_STR", reason 0x%02x",
                 ESP_BD_ADDR_HEX(param->disconnect.remote_bda), param->disconnect.reason);
        gl_profile_tab[PROFILE_A_APP_ID].is_authenticated = false; // Reset auth on disconnect
        esp_ble_gap_start_advertising(&adv_params);
        local_mtu = 23;
        break;
    case ESP_GATTS_CONF_EVT:
        ESP_LOGI(GATTS_TAG, "Confirm receive, status %d, attr_handle %d", param->conf.status, param->conf.handle);
        if (param->conf.status != ESP_GATT_OK){
            ESP_LOG_BUFFER_HEX(GATTS_TAG, param->conf.value, param->conf.len);
        }
        break;
    case ESP_GATTS_OPEN_EVT:
    case ESP_GATTS_CANCEL_OPEN_EVT:
    case ESP_GATTS_CLOSE_EVT:
    case ESP_GATTS_LISTEN_EVT:
    case ESP_GATTS_CONGEST_EVT:
    default:
        break;
    }
}


static void gatts_event_handler(esp_gatts_cb_event_t event, esp_gatt_if_t gatts_if, esp_ble_gatts_cb_param_t *param)
{
    /* If event is register event, store the gatts_if for our profile */
    if (event == ESP_GATTS_REG_EVT) {
        if (param->reg.status == ESP_GATT_OK) {
            gl_profile_tab[PROFILE_A_APP_ID].gatts_if = gatts_if;
        } else {
            ESP_LOGE(GATTS_TAG, "Reg app failed, app_id %04x, status %d",
                    param->reg.app_id,
                    param->reg.status);
            return;
        }
    }

    /* Call the profile A event handler if the gatts_if matches or is global */
    if (gatts_if == ESP_GATT_IF_NONE || gatts_if == gl_profile_tab[PROFILE_A_APP_ID].gatts_if) {
        if (gl_profile_tab[PROFILE_A_APP_ID].gatts_cb) {
            gl_profile_tab[PROFILE_A_APP_ID].gatts_cb(event, gatts_if, param);
        }
    }
}





static void init_m90e26_uart(void) {
    uart_config_t uart_config = {
        .baud_rate = M90E26_BAUD_RATE,
        .data_bits = UART_DATA_8_BITS,
        .parity    = UART_PARITY_DISABLE,
        .stop_bits = UART_STOP_BITS_1,
        .flow_ctrl = UART_HW_FLOWCTRL_DISABLE,
        .source_clk = UART_SCLK_DEFAULT,
    };
    
    ESP_ERROR_CHECK(uart_param_config(M90E26_UART_PORT_NUM, &uart_config));
    ESP_ERROR_CHECK(uart_set_pin(M90E26_UART_PORT_NUM, M90E26_TX_PIN, M90E26_RX_PIN, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE));
    ESP_ERROR_CHECK(uart_driver_install(M90E26_UART_PORT_NUM, 256, 0, 0, NULL, 0));
    
    ESP_LOGI(M90E26_TAG, "UART initialized on TX:%d RX:%d at %d baud", M90E26_TX_PIN, M90E26_RX_PIN, M90E26_BAUD_RATE);
}

// Your secret 16-byte (128-bit) AES key. KEEP THIS SECRET!
// The Server must use this exact same key to decrypt the data.
static const unsigned char aes_key[16] = {
    0x2B, 0x7E, 0x15, 0x16, 0x28, 0xAE, 0xD2, 0xA6, 
    0xAB, 0xF7, 0x15, 0x88, 0x09, 0xCF, 0x4F, 0x3C
};

static void m90e26_test_task(void *pvParameters) {
    ESP_LOGI(M90E26_TAG, "Starting M90E26 polling & broadcasting task...");
    vTaskDelay(pdMS_TO_TICKS(100)); 
    
    if (!m90e26_init(M90E26_UART_PORT_NUM)) {
        ESP_LOGE(M90E26_TAG, "Halting task due to initialization failure.");
        vTaskDelete(NULL); 
    }
    
    uint32_t message_id = 0; 
    float telemetry_data[4]; 
    uint8_t encrypted_data[16]; 
    
    // Array to hold the Manufacturer Specific Data (22 bytes)
    uint8_t manuf_data[22];
    manuf_data[0] = 0xFF; // Company ID LSB (Fake ID for testing)
    manuf_data[1] = 0xFF; // Company ID MSB

    mbedtls_aes_context aes_ctx;
    
    while (1) {
        telemetry_data[0] = m90e26_get_voltage();
        telemetry_data[1] = m90e26_get_current();
        telemetry_data[2] = m90e26_get_active_power();
        telemetry_data[3] = m90e26_get_frequency();

        message_id++;  // increment ONCE, here, before anything uses it


        // telemetry_data[0] = 1.0f;   // voltage
        // telemetry_data[1] = 2.0f;   // current
        // telemetry_data[2] = 3.0f;   // power
        // telemetry_data[3] = 4.0f;   // frequency

        // message_id = 1;  // FIXED — do not increment, comment out message_id++
        // Freeze the counter for THIS message
        unsigned char nonce_counter[16] = {0};
        unsigned char stream_block[16] = {0};
        size_t nc_off = 0;

        nonce_counter[12] = (message_id >> 24) & 0xFF;
        nonce_counter[13] = (message_id >> 16) & 0xFF;
        nonce_counter[14] = (message_id >> 8) & 0xFF;
        nonce_counter[15] = message_id & 0xFF;

        // Encrypt with this counter
        mbedtls_aes_init(&aes_ctx);
        mbedtls_aes_setkey_enc(&aes_ctx, aes_key, 128);
        mbedtls_aes_crypt_ctr(&aes_ctx, 16, &nc_off, nonce_counter, stream_block,
                            (unsigned char*)telemetry_data, encrypted_data);
        mbedtls_aes_free(&aes_ctx);

        // Pack — CRITICAL: mbedtls_aes_crypt_ctr INCREMENTS nonce_counter after use!
        // So nonce_counter[12..15] is now message_id + 1, NOT message_id.
        // Pack message_id explicitly, do NOT copy from nonce_counter.
        manuf_data[2] = (message_id >> 24) & 0xFF;
        manuf_data[3] = (message_id >> 16) & 0xFF;
        manuf_data[4] = (message_id >> 8) & 0xFF;
        manuf_data[5] = message_id & 0xFF;
        memcpy(&manuf_data[6], encrypted_data, 16);


        ESP_LOGI(M90E26_TAG, "🔍 PACKED manuf_data:");
        ESP_LOG_BUFFER_HEX(M90E26_TAG, manuf_data, 22);
        // 5. Create a CLEAN Scan Response that ONLY contains our data
        esp_ble_adv_data_t dynamic_scan_rsp = {
            .set_scan_rsp = true,
            .include_name = false,     // CRITICAL: Frees up 18 bytes!
            .include_txpower = false,  // CRITICAL: Frees up 3 bytes!
            .p_manufacturer_data = manuf_data,
            .manufacturer_len = sizeof(manuf_data)
        };

        // Push to the Bluetooth Stack
        esp_ble_gap_config_adv_data(&dynamic_scan_rsp);

        ESP_LOGI(M90E26_TAG, "Encrypted Broadcast Updated. Msg ID: %" PRIu32, message_id);
        
        vTaskDelay(pdMS_TO_TICKS(1000));
    }
}

void app_main(void)
{
    esp_err_t ret;

    // Initialize NVS.
    ret = nvs_flash_init();
    if (ret == ESP_ERR_NVS_NO_FREE_PAGES || ret == ESP_ERR_NVS_NEW_VERSION_FOUND) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK( ret );

    // Get the ESP32's MAC address to use as the serial number
    ret = esp_read_mac(my_serial_number, ESP_MAC_BT);
    if (ret != ESP_OK) {
        ESP_LOGE(GATTS_TAG, "Failed to get MAC address for serial number");
        return;
    }
    ESP_LOGI(GATTS_TAG, "My Serial Number (MAC): "ESP_BD_ADDR_STR"", ESP_BD_ADDR_HEX(my_serial_number));

    // --- CONFIGURE RELAY GPIO ---
    ESP_LOGI(GATTS_TAG, "Configuring GPIO %d for Relay", RELAY_GPIO_PIN);
    // Reset the pin to a clean state
    gpio_reset_pin(RELAY_GPIO_PIN);
    // Set the GPIO direction to OUTPUT
    gpio_set_direction(RELAY_GPIO_PIN, GPIO_MODE_OUTPUT);
    // Set the initial state to HIGH (Relay OFF)
    gpio_set_level(RELAY_GPIO_PIN, 1);

    ESP_ERROR_CHECK(esp_bt_controller_mem_release(ESP_BT_MODE_CLASSIC_BT));

    esp_bt_controller_config_t bt_cfg = BT_CONTROLLER_INIT_CONFIG_DEFAULT();
    ret = esp_bt_controller_init(&bt_cfg);
    if (ret) {
        ESP_LOGE(GATTS_TAG, "%s initialize controller failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_bt_controller_enable(ESP_BT_MODE_BLE);
    if (ret) {
        ESP_LOGE(GATTS_TAG, "%s enable controller failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_bluedroid_init();
    if (ret) {
        ESP_LOGE(GATTS_TAG, "%s init bluetooth failed: %s", __func__, esp_err_to_name(ret));
        return;
    }
    ret = esp_bluedroid_enable();
    if (ret) {
        ESP_LOGE(GATTS_TAG, "%s enable bluetooth failed: %s", __func__, esp_err_to_name(ret));
        return;
    }

    ret = esp_ble_gatts_register_callback(gatts_event_handler);
    if (ret){
        ESP_LOGE(GATTS_TAG, "gatts register error, error code = %x", ret);
        return;
    }
    ret = esp_ble_gap_register_callback(gap_event_handler);
    if (ret){
        ESP_LOGE(GATTS_TAG, "gap register error, error code = %x", ret);
        return;
    }
    ret = esp_ble_gatts_app_register(PROFILE_A_APP_ID);
    if (ret){
        ESP_LOGE(GATTS_TAG, "gatts app register error, error code = %x", ret);
        return;
    }
    esp_err_t local_mtu_ret = esp_ble_gatt_set_local_mtu(500);
    if (local_mtu_ret){
        ESP_LOGE(GATTS_TAG, "set local  MTU failed, error code = %x", local_mtu_ret);
    }


    init_m90e26_uart();
    
    // Create the test task
    xTaskCreate(m90e26_test_task, "m90e26_test_task", 4096, NULL, 5, NULL);

    return;
}