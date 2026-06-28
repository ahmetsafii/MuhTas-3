// src/screens/devices/components/DeviceGrid/index.tsx
import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import DeviceCard from './DeviceCard';
import { COLORS } from '../../../../theme';

interface DeviceGridProps {
  devices: any[];
  onDevicePress: (device: any) => void;
}

export default function DeviceGrid({ devices, onDevicePress }: DeviceGridProps) {
  if (!devices || devices.length === 0) {
    return (
      <View style={styles.emptyContainer}>
        <Text style={styles.emptyText}>No devices found in this room.</Text>
      </View>
    );
  }

  return (
    <View style={styles.grid}>
      {devices.map((device) => (
        <DeviceCard 
          key={device.id} 
          device={device} 
          onPress={onDevicePress} 
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  },
  emptyContainer: {
    padding: 30,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.card,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    marginTop: 20,
  },
  emptyText: {
    color: COLORS.textMuted,
    fontSize: 14,
  }
});