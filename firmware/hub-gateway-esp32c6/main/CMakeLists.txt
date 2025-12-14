idf_component_register(SRCS "mqtt.c" "wifi.c" "app_utils.c" "ble.c" "gattc_gatts_coex.c" "hdc1080.c"
                    PRIV_REQUIRES bt nvs_flash mqtt json driver
                    INCLUDE_DIRS  ".")
