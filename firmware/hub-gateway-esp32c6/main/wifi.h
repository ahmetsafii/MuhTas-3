/*
 * wifi.h
 *
 * Description: Manages the Wi-Fi station connection.
 */

#ifndef MAIN_WIFI_H_
#define MAIN_WIFI_H_

#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"

// --- 1. SET YOUR WI-FI DETAILS HERE ---
#define WIFI_SSID      "YOUR_WIFI_SSID"
#define WIFI_PASS      "YOUR_WIFI_PASSWORD"
// --- ---

/**
 * @brief Event Group to signal Wi-Fi connection status.
 *
 * Other modules can wait on this group.
 */
extern EventGroupHandle_t wifi_event_group;

/**
 * @brief The bit in the event group that indicates Wi-Fi is connected.
 */
extern const int WIFI_CONNECTED_BIT;
extern const int WIFI_FAIL_BIT;

/**
 * @brief Initializes the ESP32 Wi-Fi in Station mode.
 *
 * This function starts the connection process. It does not block.
 * The status can be checked using the wifi_event_group.
 */
void wifi_init_sta(const char* ssid, const char* password);
void wifi_stop_sta(void);

#endif /* MAIN_WIFI_H_ */