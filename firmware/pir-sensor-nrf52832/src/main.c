/* Standard Includes */
#include <zephyr/types.h>
#include <stddef.h>
#include <zephyr/kernel.h>
#include <zephyr/sys/printk.h>
#include <zephyr/sys/util.h>
#include <string.h>
#include <stdio.h>
#include <inttypes.h>

/* Bluetooth Includes */
#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/hci.h>

/* Crypto Includes */
#include <zephyr/logging/log.h>
#include <psa/crypto.h>
#include <psa/crypto_extra.h>

/* Hardware & Power Includes */
#include <zephyr/drivers/hwinfo.h>
#include <zephyr/drivers/gpio.h>
#include <zephyr/pm/device.h>
#include <zephyr/sys/poweroff.h>

/* Retained Memory Include */
#include "retained.h"

LOG_MODULE_REGISTER(smarthome_beacon, LOG_LEVEL_DBG);

/* ====================================================================== */
/* === Bluetooth Advertising Configuration === */
/* ====================================================================== */

#define DEVICE_NAME CONFIG_BT_DEVICE_NAME
#define DEVICE_NAME_LEN (sizeof(DEVICE_NAME) - 1)

/* Our 27-byte secure PDU structure */
#define PDU_SIZE 27
static uint8_t mfg_data[PDU_SIZE] = {
    0xFF, 0xFF, /* Company ID */
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, /* 8-byte Nonce */
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, /* 16-byte Encrypted Serial */
    0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
    0x00  /* 1-byte Motion Status */
};

/* Advertising data (29 bytes total, fits in 31) */
static const struct bt_data ad[] = {
    BT_DATA(BT_DATA_MANUFACTURER_DATA, mfg_data, PDU_SIZE)
};

/* Scan Response data */
static const struct bt_data sd[] = {
    BT_DATA(BT_DATA_NAME_COMPLETE, DEVICE_NAME, DEVICE_NAME_LEN),
};

/* ====================================================================== */
/* === Crypto Configuration === */
/* ====================================================================== */

#define APP_SUCCESS     (0)
#define APP_ERROR       (-1)

static const uint8_t g_my_secret_key[16] = {
    0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08,
    0x09, 0x0A, 0x0B, 0x0C, 0x0D, 0x0E, 0x0F, 0x10
};

static uint8_t m_plaintext_serial[16];
static uint8_t m_encrypted_serial[16];
static uint8_t m_nonce[8];
static uint8_t m_iv[16];
static psa_key_id_t g_key_id;

/* ====================================================================== */
/* === Low Power & Wakeup Configuration === */
/* ====================================================================== */

#define NON_WAKEUP_RESET_REASON (RESET_PIN | RESET_SOFTWARE | RESET_POR | RESET_DEBUG)

static struct gpio_dt_spec wakeup_gpio = {
    .port = DEVICE_DT_GET(DT_NODELABEL(gpio0)), /* Port 0 */
    .pin = 29,                                 /* Pin 29 */
    .dt_flags = GPIO_ACTIVE_HIGH               /* Set active level to HIGH */
};

/* ====================================================================== */
/* === Helper Functions (All Combined) === */
/* ====================================================================== */

void print_reset_cause(uint32_t reset_cause)
{
    if (reset_cause & RESET_DEBUG) {
        LOG_INF("Reset by debugger.");
    } else if (reset_cause & RESET_CLOCK) {
        LOG_INF("Wakeup from System OFF by GRTC.");
    } else if (reset_cause & RESET_LOW_POWER_WAKE) {
        LOG_INF("Wakeup from System OFF by GPIO.");
    } else  {
        LOG_INF("Other wake up cause 0x%08X.", reset_cause);
    }
}

int crypto_init(void)
{
    psa_status_t status;
    status = psa_crypto_init();
    if (status != PSA_SUCCESS) {
        LOG_ERR("psa_crypto_init failed! (Error: %d)", status);
        return APP_ERROR;
    }
    return APP_SUCCESS;
}

int get_hw_serial(void)
{
    uint8_t hw_id[8];
    ssize_t len;

    LOG_INF("Fetching 8-byte hardware serial number...");
    len = hwinfo_get_device_id(hw_id, sizeof(hw_id));

    if (len != 8) {
        LOG_ERR("Could not get 8-byte device ID, got %d", (int)len);
        return APP_ERROR;
    }
    memcpy(m_plaintext_serial, hw_id, sizeof(hw_id));
    memset(m_plaintext_serial + sizeof(hw_id), 0x00, sizeof(m_plaintext_serial) - sizeof(hw_id));
    LOG_HEXDUMP_INF(m_plaintext_serial, sizeof(m_plaintext_serial), "Plaintext Padded Serial (16 bytes):");
    return APP_SUCCESS;
}

int import_key(void)
{
    psa_status_t status;
    psa_key_attributes_t key_attributes = PSA_KEY_ATTRIBUTES_INIT;

    LOG_INF("Importing static 128-bit AES key...");
    psa_set_key_usage_flags(&key_attributes, PSA_KEY_USAGE_ENCRYPT);
    psa_set_key_lifetime(&key_attributes, PSA_KEY_LIFETIME_VOLATILE);
    psa_set_key_algorithm(&key_attributes, PSA_ALG_CBC_NO_PADDING);
    psa_set_key_type(&key_attributes, PSA_KEY_TYPE_AES);
    psa_set_key_bits(&key_attributes, 128);

    status = psa_import_key(&key_attributes, g_my_secret_key,
                            sizeof(g_my_secret_key), &g_key_id);
    psa_reset_key_attributes(&key_attributes);

    if (status != PSA_SUCCESS) {
        LOG_INF("psa_import_key failed! (Error: %d)", status);
        return APP_ERROR;
    }
    LOG_INF("Static AES key imported successfully!");
    return APP_SUCCESS;
}

int encrypt_serial_with_nonce(void)
{
    uint32_t olen;
    psa_status_t status;
    psa_cipher_operation_t operation = PSA_CIPHER_OPERATION_INIT;

    status = psa_generate_random(m_nonce, sizeof(m_nonce));
    if (status != PSA_SUCCESS) {
        LOG_ERR("psa_generate_random failed! (Error: %d)", status);
        return APP_ERROR;
    }

    memcpy(m_iv, m_nonce, sizeof(m_nonce));
    memset(m_iv + sizeof(m_nonce), 0x00, sizeof(m_iv) - sizeof(m_nonce));

    status = psa_cipher_encrypt_setup(&operation, g_key_id, PSA_ALG_CBC_NO_PADDING);
    if (status != PSA_SUCCESS) {
        LOG_ERR("psa_cipher_encrypt_setup failed! (Error: %d)", status);
        return APP_ERROR;
    }

    status = psa_cipher_set_iv(&operation, m_iv, sizeof(m_iv));
    if (status != PSA_SUCCESS) {
        LOG_ERR("psa_cipher_set_iv failed! (Error: %d)", status);
        psa_cipher_abort(&operation);
        return APP_ERROR;
    }

    status = psa_cipher_update(&operation, m_plaintext_serial,
                   sizeof(m_plaintext_serial), m_encrypted_serial,
                   sizeof(m_encrypted_serial), &olen);
    if (status != PSA_SUCCESS || olen != 16) {
        LOG_ERR("psa_cipher_update failed! (Error: %d)", status);
        psa_cipher_abort(&operation);
        return APP_ERROR;
    }

    status = psa_cipher_finish(&operation, m_encrypted_serial + olen,
                   sizeof(m_encrypted_serial) - olen,
                   &olen);
    if (status != PSA_SUCCESS) {
        LOG_ERR("psa_cipher_finish failed! (Error: %d)", status);
        psa_cipher_abort(&operation);
        return APP_ERROR;
    }
    psa_cipher_abort(&operation);
    return APP_SUCCESS;
}

static void encrypt_and_update_ble_data(uint8_t motion_status)
{
    int err;
    LOG_INF("--- Updating BLE Data ---");

    err = encrypt_serial_with_nonce();
    if (err != APP_SUCCESS) {
        LOG_ERR("Failed to encrypt data!");
        return;
    }

    memcpy(&mfg_data[2], m_nonce, sizeof(m_nonce));
    memcpy(&mfg_data[10], m_encrypted_serial, sizeof(m_encrypted_serial));
    mfg_data[26] = motion_status;

    err = bt_le_adv_update_data(ad, ARRAY_SIZE(ad), sd, ARRAY_SIZE(sd));
    if (err) {
        LOG_ERR("Failed to update advertising data (err %d)", err);
    } else {
        LOG_HEXDUMP_INF(mfg_data, PDU_SIZE, "New BLE PDU:");
        LOG_INF("Advertising data updated!");
    }
}

static void bt_ready(int err)
{
    char addr_s[BT_ADDR_LE_STR_LEN];
    bt_addr_le_t addr = {0};
    size_t count = 1;

    if (err) {
        LOG_ERR("Bluetooth init failed (err %d)", err);
        return;
    }
    LOG_INF("Bluetooth initialized");

    LOG_INF("--- Performing initial encryption ---");
    /* We always set motion state to 1 on wakeup */
    err = encrypt_serial_with_nonce();
    if (err != APP_SUCCESS) {
        LOG_ERR("Initial encryption failed!");
        return;
    }

    memcpy(&mfg_data[2], m_nonce, sizeof(m_nonce));
    memcpy(&mfg_data[10], m_encrypted_serial, sizeof(m_encrypted_serial));
    mfg_data[26] = 1; /* Initial motion state is 1 (motion detected) */

    LOG_HEXDUMP_INF(mfg_data, PDU_SIZE, "Initial BLE PDU:");

    err = bt_le_adv_start(BT_LE_ADV_NCONN_IDENTITY, ad, ARRAY_SIZE(ad),
                  sd, ARRAY_SIZE(sd));
    if (err) {
        LOG_ERR("Advertising failed to start (err %d)", err);
        return;
    }

    bt_id_get(&addr, &count);
    bt_addr_le_to_str(&addr, addr_s, sizeof(addr_s));
    LOG_INF("Secure Smarthome Beacon started, advertising as %s", addr_s);
}

/* ====================================================================== */
/* === NEW Main Function === */
/* ====================================================================== */

int main(void)
{
    int rc;
    uint32_t reset_cause;
    const struct device *const cons = DEVICE_DT_GET(DT_CHOSEN(zephyr_console));

    /* 1. Basic console init */
    if (!device_is_ready(cons)) {
        /* Can't print, so just loop */
        return 0;
    }
    LOG_INF("\n--- Secure BLE Beacon with Low Power ---");

    /* 2. Get and print reset cause */
    hwinfo_get_reset_cause(&reset_cause);
    print_reset_cause(reset_cause);

    /* 3. Configure wakeup GPIO as input (needed for both paths) */
    if (!device_is_ready(wakeup_gpio.port)) {
        LOG_ERR("GPIO device %s not ready", wakeup_gpio.port->name);
        return 0;
    }
    rc = gpio_pin_configure_dt(&wakeup_gpio, GPIO_INPUT);
    if (rc < 0) {
        LOG_ERR("Could not configure P0.%d GPIO (%d)", wakeup_gpio.pin, rc);
        return 0;
    }

    /* 4. Retained memory logic */
    if (IS_ENABLED(CONFIG_APP_USE_RETAINED_MEM)) {
        bool retained_ok = retained_validate();

        if (reset_cause & NON_WAKEUP_RESET_REASON) {
            retained.boots = 0;
            retained.off_count = 0;
            retained.uptime_sum = 0;
            retained.uptime_latest = 0;
            retained_ok = true;
        }
        retained.boots += 1;
        retained_update();

        LOG_INF("Retained data: %s", retained_ok ? "valid" : "INVALID");
        LOG_INF("Boot count: %u", retained.boots);
    }

    /* 5. *** CORE LOGIC BRANCH *** */
    if (reset_cause & RESET_LOW_POWER_WAKE) {
        /* --- WAKEUP PATH: Advertise for 60 seconds --- */
        LOG_INF("GPIO wakeup detected! Advertising for 60 seconds...");

        /* 5a. Init Crypto */
        if (crypto_init() != APP_SUCCESS) return 0;
        if (get_hw_serial() != APP_SUCCESS) return 0;
        if (import_key() != APP_SUCCESS) return 0;

        /* 5b. Init and start BLE */
        rc = bt_enable(bt_ready); /* bt_ready does the first adv */
        if (rc) {
            LOG_ERR("Bluetooth init failed (err %d)", rc);
        } else {
            /* 5c. Run the advertising period */
            LOG_INF("Advertising for 2 seconds...");

            /* * bt_ready() already started the advertising.
             * We just sleep here to keep the chip on.
             * This sleep is for 2000 milliseconds (2 seconds).
             */
            k_sleep(K_MSEC(1000));

            LOG_INF("2-second beacon period finished.");
            bt_le_adv_stop();
            bt_disable();
        }
    } else {
        /* --- COLD BOOT PATH: Sleep immediately --- */
        LOG_INF("Cold boot or other reset. Setting up wakeup pin.");
    }

    /* 6. --- COMMON POWER OFF SEQUENCE --- */
    LOG_INF("Configuring P0.29 as wakeup interrupt and powering off.");

    rc = gpio_pin_interrupt_configure_dt(&wakeup_gpio, GPIO_INT_LEVEL_ACTIVE);
    if (rc < 0) {
        LOG_ERR("Could not configure P0.%d GPIO interrupt (%d)", wakeup_gpio.pin, rc);
        return 0;
    }

    rc = pm_device_action_run(cons, PM_DEVICE_ACTION_SUSPEND);
    if (rc < 0) {
        LOG_ERR("Could not suspend console (%d)", rc);
    }

    /* 7. Update retained memory before sleeping */
    if (IS_ENABLED(CONFIG_APP_USE_RETAINED_MEM)) {
        retained.off_count += 1;
        retained_update();
    }

    hwinfo_clear_reset_cause();
    sys_poweroff();

    LOG_ERR("Should not be here!");
    return 0;
}