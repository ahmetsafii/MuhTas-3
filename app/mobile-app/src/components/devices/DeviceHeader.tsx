// src/components/devices/DeviceHeader.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../theme';
import DeviceStatusBadge from './DeviceStatusBadge';

interface DeviceHeaderProps {
  device: any; 
  onEdit: () => void;
}

export default function DeviceHeader({ device, onEdit }: DeviceHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.titleContainer}>
        <View style={styles.nameRow}>
          <Text style={styles.name}>{device.name}</Text>
          <DeviceStatusBadge device={device} />
        </View>
        <Text style={styles.room}>{device.room_name}</Text>
      </View>
      
      <TouchableOpacity onPress={onEdit} style={styles.editButton}>
        <MaterialCommunityIcons name="cog" size={24} color={COLORS.text} />
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center', // Changed from flex-start to keep the button centered in a shorter header
    paddingHorizontal: SIZES.padding,
    paddingVertical: 8,   // Reduced from 15 to make it shorter
  },
  titleContainer: {
    flex: 1,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center', 
    gap: 12,              
    marginBottom: 2,      // Reduced from 4
  },
  name: {
    fontSize: 22,         // Slightly reduced from 24 to match the shorter profile
    fontWeight: 'bold',
    color: COLORS.text,
  },
  room: {
    fontSize: 14,         // Slightly reduced from 16
    color: COLORS.gray,
  },
  editButton: {
    padding: 8,
  },
});