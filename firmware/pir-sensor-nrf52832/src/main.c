/* main.c - Application main entry point */

/*
 * Copyright (c) 2015-2016 Intel Corporation
 *
 * SPDX-License-Identifier: Apache-2.0
 */

#include <zephyr/types.h>
#include <stddef.h>
#include <zephyr/kernel.h>
#include <zephyr/sys/printk.h>
#include <zephyr/sys/util.h>
#include <string.h> /* <-- ADDED for memcpy */

#include <zephyr/bluetooth/bluetooth.h>
#include <zephyr/bluetooth/hci.h>

/* <-- ADDED for Serial Number */
#include <zephyr/drivers/hwinfo.h>

#define DEVICE_NAME CONFIG_BT_DEVICE_NAME
#define DEVICE_NAME_LEN (sizeof(DEVICE_NAME) - 1)

/*
 * Define our custom Manufacturer Specific Data.
 * 11 bytes total:
 * 2 bytes: Company ID (0xFFFF)
 * 8 bytes: Device SN (to be filled in main())
 * 1 byte:  Motion (0x00)
 */
static uint8_t mfg_data[11] = {
    0xFF, 0xFF, /* Company ID */
    0x00, 0x00, 0x00, 0x00, /* 8-byte SN placeholder */
    0x00, 0x00, 0x00, 0x00,
    0x00  /* Byte 10: Motion Status */
};


/* * Set Advertisement data.
 * We are no longer an Eddystone beacon.
 */
static const struct bt_data ad[] = {
    BT_DATA_BYTES(BT_DATA_FLAGS, BT_LE_AD_NO_BREDR),
    /* * Point to our custom manufacturer data.
     * The BT_DATA macro takes a pointer and the data length.
     */
    BT_DATA(BT_DATA_MANUFACTURER_DATA, mfg_data, sizeof(mfg_data))
};

/* Set Scan Response data (unchanged) */
static const struct bt_data sd[] = {
    BT_DATA(BT_DATA_NAME_COMPLETE, DEVICE_NAME, DEVICE_NAME_LEN),
};

/**
 * @brief Helper function to print the SN
 */
static void print_hex_array(const char *prefix, const uint8_t *data, size_t len)
{
    printk("%s", prefix);
    for (size_t i = 0; i < len; i++) {
        printk("%02x", data[i]);
    }
    printk("\n");
}


/**
 * @brief Function to update the motion data in the advertisement packet.
 * @param motion_status The new status (0 or 1).
 */
static void update_motion_data(uint8_t motion_status)
{
    int err;

    /* Update the 11th byte (index 10) of our data array */
    mfg_data[10] = motion_status;

    /* * Update the advertising data. This will broadcast the new
     * value without needing to stop and restart advertising.
     */
    err = bt_le_adv_update_data(ad, ARRAY_SIZE(ad), sd, ARRAY_SIZE(sd));
    if (err) {
        printk("Failed to update advertising data (err %d)\n", err);
    } else {
        printk("Advertising data updated: motion = %u\n", motion_status);
    }
}

static void bt_ready(int err)
{
    char addr_s[BT_ADDR_LE_STR_LEN];
    bt_addr_le_t addr = {0};
    size_t count = 1;

    if (err) {
        printk("Bluetooth init failed (err %d)\n", err);
        return;
    }

    printk("Bluetooth initialized\n");

    /* Start advertising */
    err = bt_le_adv_start(BT_LE_ADV_NCONN_IDENTITY, ad, ARRAY_SIZE(ad),
                  sd, ARRAY_SIZE(sd));
    if (err) {
        printk("Advertising failed to start (err %d)\n", err);
        return;
    }

    bt_id_get(&addr, &count);
    bt_addr_le_to_str(&addr, addr_s, sizeof(addr_s));

    /* Updated print message */
    printk("Custom Beacon started, advertising as %s\n", addr_s);
}

int main(void)
{
    int err;
    uint8_t motion_state = 0; /* Our data state */
    ssize_t id_len; /* To store the actual ID length */

    printk("Starting Custom Beacon Demo\n");

    /*
     * --- GET DEVICE SN ---
     * Get the nRF SoC's 8-byte unique ID and copy it
     * directly into our advertising data array at offset 2.
     */
    id_len = hwinfo_get_device_id(&mfg_data[2], 8);

    if (id_len == 8) {
        /* Print the SN to the console for verification */
        print_hex_array("Device SN: ", &mfg_data[2], 8);
    } else {
        printk("Could not get 8-byte device SN (err %d)\n", (int)id_len);
    }
    /* --- END --- */


    /* Initialize the Bluetooth Subsystem */
    err = bt_enable(bt_ready);
    if (err) {
        printk("Bluetooth init failed (err %d)\n", err);
        return 0; /* Return on error */
    }

    /* * This loop is a demonstration.
     * In your real project, you would call update_motion_data()
     * inside an interrupt or callback when your sensor detects motion.
     */
    while (1) {
        k_sleep(K_SECONDS(5)); /* Wait 5 seconds */

        /* Toggle the state */
        motion_state = !motion_state;

        /* Call the update function */
        update_motion_data(motion_state);
    }
    return 0;
}