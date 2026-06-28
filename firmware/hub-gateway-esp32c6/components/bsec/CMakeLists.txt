idf_component_register(
    INCLUDE_DIRS "include"
    PRIV_REQUIRES "driver" "esp_timer"
)

# Force the exact path to the directory containing libalgobsec.a
set(BSEC_LIB_PATH "${CMAKE_CURRENT_SOURCE_DIR}/lib/esp32")

# Link the library
target_link_libraries(${COMPONENT_LIB} INTERFACE "-L${BSEC_LIB_PATH}")
target_link_libraries(${COMPONENT_LIB} INTERFACE algobsec)