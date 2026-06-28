// src/screens/devices/components/DevicesHeader.tsx
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../../theme';

interface DevicesHeaderProps {
  onAddDevice: () => void;
}

export default function DevicesHeader({ onAddDevice }: DevicesHeaderProps) {
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle}>Devices</Text>
      <TouchableOpacity style={styles.addDeviceBtn} onPress={onAddDevice} activeOpacity={0.7}>
        <Text style={styles.addDeviceText}>+ Add Device</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row', 
    justifyContent: 'space-between', 
    alignItems: 'center',
    paddingHorizontal: SIZES.padding, 
    paddingTop: 60, 
    paddingBottom: 15,
    backgroundColor: COLORS.background, 
    zIndex: 10,
  },
  headerTitle: { 
    color: COLORS.text, 
    fontSize: 32, 
    fontWeight: 'bold' 
  },
  addDeviceBtn: {
    backgroundColor: 'rgba(77, 67, 229, 0.15)', 
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.primary,
  },
  addDeviceText: {
    color: COLORS.primary,
    fontSize: 14,
    fontWeight: 'bold',
  },
});