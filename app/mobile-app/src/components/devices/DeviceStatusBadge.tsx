// src/components/devices/DeviceStatusBadge.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../../theme';
import { getBatteryIcon, getDeviceBattery } from '../../utils/deviceHelpers';

export default function DeviceStatusBadge({ device }: { device: any }) {
  const type = device?.type;

  // Motion sensors deep-sleep — online/offline is meaningless. Hide completely.
  if (type === 'MOTION') {
    return null; 
  }

  const isOnline = device.is_online === 1;

  // Only HUB has a real battery reading. Relay/others: no battery.
  const batteryLevel = type === 'HUB' ? getDeviceBattery(device) : null;

  return (
    <View style={styles.container}>
      <View style={styles.statusContainer}>
        <View style={[styles.dot, { backgroundColor: isOnline ? COLORS.success : COLORS.error }]} />
        <Text style={styles.statusText}>{isOnline ? 'Online' : 'Offline'}</Text>
      </View>

      {batteryLevel !== null && (
        <View style={styles.batteryContainer}>
          <MaterialCommunityIcons
            name={getBatteryIcon(batteryLevel)}
            size={16}
            color={batteryLevel > 20 ? COLORS.text : COLORS.error}
          />
          <Text style={styles.batteryText}>{batteryLevel}%</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  statusContainer: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  statusText: { fontSize: 12, color: COLORS.text, fontWeight: '500' },
  batteryContainer: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  batteryText: { fontSize: 12, color: COLORS.text, fontWeight: '500' },
});