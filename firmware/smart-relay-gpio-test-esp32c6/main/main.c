#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"
#include "esp_log.h"

#define RELAY_GPIO_PIN 6
#define TAG "RELAY_TEST"

void app_main(void) {
    ESP_LOGI(TAG, "--- ESP32 RELAY TOGGLE TEST STARTING ---");
    ESP_LOGI(TAG, "Configuring GPIO %d as OUTPUT...", RELAY_GPIO_PIN);

    // Reset pin to a clean state and configure as output
    gpio_reset_pin(RELAY_GPIO_PIN);
    gpio_set_direction(RELAY_GPIO_PIN, GPIO_MODE_OUTPUT);

    int relay_state = 0;

    while (1) {
        // Toggle the state variable (0 becomes 1, 1 becomes 0)
        relay_state = !relay_state;
        
        // Drive the GPIO pin
        gpio_set_level(RELAY_GPIO_PIN, relay_state);
        
        // Log the current state
        if (relay_state) {
            ESP_LOGI(TAG, "Relay State: ON (HIGH)");
        } else {
            ESP_LOGI(TAG, "Relay State: OFF (LOW)");
        }

        // Wait for 2 seconds before toggling again
        vTaskDelay(pdMS_TO_TICKS(2000));
    }
}