idf_component_register(SRCS "m90e26.c" "main.c"
                    PRIV_REQUIRES bt nvs_flash driver mbedtls
                    INCLUDE_DIRS ".")
