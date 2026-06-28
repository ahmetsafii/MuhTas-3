// src/screens/home/components/ControlCenter/RelaySwitch.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../../../theme';

interface RelaySwitchProps {
  device: {
    id: number;
    name: string;
    state: string; // 'ON' or 'OFF'
    icon?: string;
  };
  onToggle: (id: number, currentState: string) => void;
  isLoading?: boolean; // NEW PROP
}

export default function RelaySwitch({ device, onToggle, isLoading }: RelaySwitchProps) {
  const isOn = device.state === 'ON';

  // Fallback to a bulb icon if the database doesn't provide one
  const iconName = device.icon || (isOn ? 'lightbulb-on' : 'lightbulb-outline');

  return (
    <TouchableOpacity 
      style={[
        styles.card, 
        isOn && styles.cardOn, 
        isLoading && styles.cardLoading // Dim the card slightly while loading
      ]} 
      activeOpacity={0.7}
      onPress={() => onToggle(device.id, device.state)}
      disabled={isLoading} // Prevent spam clicking while request is pending
    >
      <View style={[styles.iconContainer, isOn && styles.iconContainerOn]}>
        {isLoading ? (
          // Show spinner if loading
          <ActivityIndicator color={isOn ? COLORS.warning : COLORS.textMuted} size="small" />
        ) : (
          // Show normal icon if not loading
          <MaterialCommunityIcons 
            name={iconName as any} 
            size={28} 
            color={isOn ? COLORS.warning : COLORS.textMuted} 
          />
        )}
      </View>
      
      <Text style={[styles.deviceName, isOn && styles.deviceNameOn]} numberOfLines={1}>
        {device.name}
      </Text>
      
      <Text style={[styles.deviceState, isOn && styles.deviceStateOn]}>
        {isLoading ? 'WAIT...' : (isOn ? 'ON' : 'OFF')}
      </Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '47%', // 2 columns
    backgroundColor: 'rgba(26, 25, 45, 0.6)', // Off state: dark glass
    borderRadius: SIZES.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 15,
  },
  cardOn: {
    backgroundColor: 'rgba(77, 67, 229, 0.2)', // On state: glowing primary color background
    borderColor: COLORS.primary, // Bright purple border
  },
  cardLoading: {
    opacity: 0.7, // Visual feedback that the card is busy
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  iconContainerOn: {
    backgroundColor: 'rgba(243, 156, 18, 0.15)', // Subtle yellow glow behind the icon
  },
  deviceName: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 4,
  },
  deviceNameOn: {
    color: COLORS.text, 
  },
  deviceState: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: 'bold',
  },
  deviceStateOn: {
    color: COLORS.primary, // Matches the border glow
  }
});