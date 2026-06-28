#ifndef MQTT_APP_H
#define MQTT_APP_H

#include <stdint.h>

/**
 * @brief Initialize and start the MQTT client.
 */
void mqtt_app_start(void);

/**
 * @brief Publishes sensor data to the MQTT broker.
 * * This function takes the real T/RH values, generates simulated 
 * but smooth CO2 and AQI values, and sends a JSON payload.
 * * @param temperature Real temperature from HDC1080
 * @param humidity Real humidity from HDC1080
 */
void mqtt_publish_telemetry(float temp, float hum, float press, float gas_res, float co2, float iaq, float voc);
void mqtt_publish_motion_event(uint8_t *mac, uint8_t *nonce, uint8_t *ciphertext, uint8_t motion_state);
void mqtt_send_device_status(uint8_t *mac_addr, const char *status);
void mqtt_send_command_response(const char* method, const char* status, const char* message);
void mqtt_publish_ai_audio(const char* ai_label, const uint8_t* raw_audio, size_t audio_len);
void mqtt_publish_energy(const uint8_t *mac, const uint8_t *manuf_data, uint8_t len);

#endif