idf_component_register(SRCS "bme688.c" "i2c_peripherals.c" "hdc1080.c"
                       INCLUDE_DIRS "include"
                       REQUIRES driver
                       PRIV_REQUIRES freertos)