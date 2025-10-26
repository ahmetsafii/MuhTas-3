#include <stdio.h>
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "driver/gpio.h"

#define IO8   8   // CE (active-low, we drive HIGH)
#define IO10  10  // TD pin (drive LOW)
#define PGOOD 4   // BQ24072 PGOOD
#define CHG   5   // BQ24072 CHG

void app_main(void)
{
    // --- Configure outputs ---
    gpio_reset_pin(IO8);
    gpio_reset_pin(IO10);
    gpio_set_direction(IO8, GPIO_MODE_OUTPUT);
    gpio_set_direction(IO10, GPIO_MODE_OUTPUT);

    // --- Configure inputs ---
    gpio_reset_pin(PGOOD);
    gpio_reset_pin(CHG);
    gpio_set_direction(PGOOD, GPIO_MODE_INPUT);
    gpio_set_direction(CHG, GPIO_MODE_INPUT);

    // --- Set required output levels ---
    gpio_set_level(IO8, 0);   // HIGH → disables charger (active-low CE)
    gpio_set_level(IO10, 0);  // LOW → TD line low

    printf("BQ24072 test started...\n");

    // --- Periodically read and print ---
    while (1)
    {
        int pgood_state = gpio_get_level(PGOOD);
        int chg_state   = gpio_get_level(CHG);

        printf("PGOOD: %d | CHG: %d\n", pgood_state, chg_state);
        vTaskDelay(pdMS_TO_TICKS(1000)); // every 1 second
    }
}
