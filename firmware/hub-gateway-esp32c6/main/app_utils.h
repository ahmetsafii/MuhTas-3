/*
 * app_utils.h
 *
 * Description: Header for application-wide utility functions.
 */

#ifndef MAIN_APP_UTILS_H_
#define MAIN_APP_UTILS_H_

#include <stddef.h>

/**
 * @brief Gets the device's factory MAC address as a 12-character hex string.
 *
 * This is used as the unique serial number for the device.
 *
 * @param buffer The buffer to write the serial number string into.
 * @param len The length of the buffer. Must be at least 13 bytes (12 chars + null).
 */
void app_get_serial_number(char* buffer, size_t len);


#endif /* MAIN_APP_UTILS_H_ */