idf_component_register(SRCS "mqtt.c" "wifi.c" "app_utils.c" "ble.c" "gattc_gatts_coex.c" "time_sync.c"
                    PRIV_REQUIRES bt nvs_flash mqtt json driver sensors bsec esp_adc
                    INCLUDE_DIRS  ".")