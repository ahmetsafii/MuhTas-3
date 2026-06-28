#include <time.h>
#include <sys/time.h>
#include "esp_sntp.h"
#include "esp_log.h"
#include "time_sync.h"

static const char *TAG = "TIME_SYNC";

void time_sync_init(void)
{
    ESP_LOGI(TAG, "Initializing SNTP");
    esp_sntp_setoperatingmode(SNTP_OPMODE_POLL);
    
    // Use standard NTP pool
    esp_sntp_setservername(0, "pool.ntp.org");
    
    esp_sntp_init();

    // Set Timezone to Turkey (UTC+3, No DST)
    // POSIX format: "TRT-3" means Standard Time is TRT, Offset is -3 hours from UTC
    setenv("TZ", "TRT-3", 1);
    tzset();
}

void time_sync_obtain_time(void)
{
    // Wait for time to be set
    time_t now = 0;
    struct tm timeinfo = { 0 };
    int retry = 0;
    const int retry_count = 10;

    while (sntp_get_sync_status() == SNTP_SYNC_STATUS_RESET && ++retry < retry_count) {
        ESP_LOGI(TAG, "Waiting for system time to be set... (%d/%d)", retry, retry_count);
        vTaskDelay(2000 / portTICK_PERIOD_MS);
    }
    
    time(&now);
    localtime_r(&now, &timeinfo);
    
    // Verify
    if (timeinfo.tm_year < (2016 - 1900)) {
        ESP_LOGE(TAG, "System time NOT set yet.");
    } else {
        ESP_LOGI(TAG, "System time is set: %s", asctime(&timeinfo));
    }
}