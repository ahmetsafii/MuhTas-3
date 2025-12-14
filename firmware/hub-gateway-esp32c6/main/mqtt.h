/*
 * mqtt.h
 *
 * Description: Manages the MQTT client connection and subscriptions.
 */

#ifndef MAIN_MQTT_H_
#define MAIN_MQTT_H_

#include <stdint.h>

/**
 * @brief Starts the MQTT client.
 *
 * This function will internally wait for the Wi-Fi connection
 * to be established before attempting to connect to the MQTT broker.
 */
void mqtt_app_start(void);


void mqtt_publish_telemetry(float temp, float hum);
void mqtt_publish_motion_event(const uint8_t *beacon_nonce, const uint8_t *beacon_ciphertext, uint8_t motion_state);
void mqtt_publish_relay_status(const char *relay_sn, const char *state);
void mqtt_publish_connection_status(const char *device_sn, const char *status);

#endif /* MAIN_MQTT_H_ */