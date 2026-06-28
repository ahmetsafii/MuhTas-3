#include "wifi.h"
#include "esp_log.h"
#include "esp_wifi.h"
#include "esp_event.h"
#include "nvs_flash.h"
#include "mqtt.h"
#include "time_sync.h"

// Define the event group and bits
EventGroupHandle_t wifi_event_group;
const int WIFI_CONNECTED_BIT = BIT0;
const int WIFI_FAIL_BIT = BIT1; // 🛠️ NEW: Fail bit

static const char *TAG = "WIFI_STA";
static int s_retry_num = 0;
#define WIFI_MAXIMUM_RETRY 3 // Reduced to 3 so the mobile app doesn't wait too long

// Safety flag to prevent double-initialization crashes
static bool is_wifi_driver_initialized = false; 

static void event_handler(void* arg, esp_event_base_t event_base,
                                int32_t event_id, void* event_data)
{
    if (event_base == WIFI_EVENT && event_id == WIFI_EVENT_STA_START) {
        esp_wifi_connect();
    } else if (event_base == WIFI_EVENT && event_id == WIFI_EVENT_STA_DISCONNECTED) {
        if (s_retry_num < WIFI_MAXIMUM_RETRY) {
            esp_wifi_connect();
            s_retry_num++;
            ESP_LOGI(TAG, "Retry to connect to the AP");
        } else {
            // 🛠️ NEW: Tell the background task we officially failed
            xEventGroupSetBits(wifi_event_group, WIFI_FAIL_BIT); 
            ESP_LOGE(TAG, "Connect to the AP failed");
        }
    } else if (event_base == IP_EVENT && event_id == IP_EVENT_STA_GOT_IP) {
        ip_event_got_ip_t* event = (ip_event_got_ip_t*) event_data;
        ESP_LOGI(TAG, "🌍 Got IP Address: " IPSTR, IP2STR(&event->ip_info.ip));
        
        s_retry_num = 0;
        // Tell the background task we succeeded (if provisioning)
        xEventGroupSetBits(wifi_event_group, WIFI_CONNECTED_BIT); 


        time_sync_init();
        // 🚀 CRITICAL ARCHITECTURE FIX: 
        // Only start the MQTT client now that we actually have internet access!
        mqtt_app_start();
    }
}

void wifi_init_sta(const char* ssid, const char* password)
{
    // Only initialize the core drivers once, even on retries!
    if (!is_wifi_driver_initialized) {
        wifi_event_group = xEventGroupCreate();

        // 1. Initialize TCP/IP network interface safely
        esp_err_t ret = esp_netif_init();
        if (ret != ESP_OK && ret != ESP_ERR_INVALID_STATE) {
            ESP_ERROR_CHECK(ret);
        }

        // 2. 🛠️ CRITICAL FIX: Create the default event loop safely
        ret = esp_event_loop_create_default();
        if (ret != ESP_OK && ret != ESP_ERR_INVALID_STATE) {
            ESP_ERROR_CHECK(ret);
        }

        // Now this will succeed because the event loop exists!
        esp_netif_create_default_wifi_sta();

        wifi_init_config_t cfg = WIFI_INIT_CONFIG_DEFAULT();
        ESP_ERROR_CHECK(esp_wifi_init(&cfg));

        esp_event_handler_instance_t instance_any_id;
        esp_event_handler_instance_t instance_got_ip;
        ESP_ERROR_CHECK(esp_event_handler_instance_register(WIFI_EVENT, ESP_EVENT_ANY_ID, &event_handler, NULL, &instance_any_id));
        ESP_ERROR_CHECK(esp_event_handler_instance_register(IP_EVENT, IP_EVENT_STA_GOT_IP, &event_handler, NULL, &instance_got_ip));
        
        is_wifi_driver_initialized = true;
    }

    // Reset retry counter and event bits for the new attempt
    s_retry_num = 0;
    xEventGroupClearBits(wifi_event_group, WIFI_CONNECTED_BIT | WIFI_FAIL_BIT);

    wifi_config_t wifi_config = {
        .sta = {
            .threshold.rssi = -127,
            .pmf_cfg = { .capable = true, .required = false },
        },
    };

    if (ssid != NULL) strncpy((char *)wifi_config.sta.ssid, ssid, sizeof(wifi_config.sta.ssid));
    if (password != NULL) strncpy((char *)wifi_config.sta.password, password, sizeof(wifi_config.sta.password));

    ESP_ERROR_CHECK(esp_wifi_set_mode(WIFI_MODE_STA));
    ESP_ERROR_CHECK(esp_wifi_set_config(WIFI_IF_STA, &wifi_config));
    
    ESP_LOGI(TAG, "Starting Wi-Fi and attempting connection...");
    ESP_ERROR_CHECK(esp_wifi_start());
}

// 🛠️ NEW: A way to safely stop Wi-Fi if the password was wrong
void wifi_stop_sta(void) {
    if (is_wifi_driver_initialized) {
        esp_wifi_stop();
        ESP_LOGI(TAG, "Wi-Fi stopped, ready for new credentials.");
    }
}