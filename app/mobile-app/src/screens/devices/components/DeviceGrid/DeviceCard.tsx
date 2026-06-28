// src/screens/devices/components/DeviceGrid/DeviceCard.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../../theme';

interface DeviceCardProps {
  device: any;
  onPress: (device: any) => void;
}

export default function DeviceCard({ device, onPress }: DeviceCardProps) {
  const isOnline = device.is_online === 1;

  // Format the device type to look nicer (e.g., "MOTION" -> "Motion Sensor")
  const getDeviceTypeLabel = (type: string) => {
    switch(type) {
      case 'HUB': return 'Hub';
      case 'RELAY': return 'Smart Switch';
      case 'MOTION': return 'Motion Sensor';
      default: return 'Device';
    }
  };

  return (
    <TouchableOpacity 
      style={[styles.card, !isOnline && styles.cardOffline]} 
      activeOpacity={0.7}
      onPress={() => onPress(device)}
    >
      {/* Top Row: Icon and Status Dot */}
      <View style={styles.topRow}>
        <View style={[styles.iconContainer, isOnline && styles.iconContainerOnline]}>
          <MaterialCommunityIcons 
            name={device.icon as any || "devices"} 
            size={24} 
            color={isOnline ? COLORS.primary : COLORS.textMuted} 
          />
        </View>
        <View style={[styles.statusDot, { backgroundColor: isOnline ? COLORS.success : COLORS.danger }]} />
      </View>

      {/* Bottom Row: Name and Subtitles */}
      <View style={styles.textContainer}>
        <Text style={styles.deviceName} numberOfLines={1}>{device.name}</Text>
        <Text style={styles.deviceType}>{getDeviceTypeLabel(device.type)}</Text>
        
        {/* Show which room it belongs to */}
        {device.room_name && (
          <Text style={styles.roomName}>{device.room_name}</Text>
        )}
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '47%',
    backgroundColor: 'rgba(26, 25, 45, 0.6)',
    borderRadius: SIZES.radiusMd,
    padding: 15,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 15,
  },
  cardOffline: {
    opacity: 0.6, // Dims the entire card if offline
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 15,
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconContainerOnline: {
    backgroundColor: 'rgba(77, 67, 229, 0.15)', // Light primary glow
  },
  statusDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginTop: 4,
  },
  textContainer: {
    justifyContent: 'flex-end',
  },
  deviceName: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  deviceType: {
    color: COLORS.primary,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 2,
  },
  roomName: {
    color: COLORS.textMuted,
    fontSize: 10,
  }
});