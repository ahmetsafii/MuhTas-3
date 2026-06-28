// src/screens/security/components/SecurityControls.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../theme';

interface SecurityControlsProps {
  settings: any;
  onToggleSetting: (key: string, currentValue: number) => void;
  disabled: boolean; // Disable if no hub
}

export default function SecurityControls({ settings, onToggleSetting, disabled }: SecurityControlsProps) {
  
  // Helper to render an individual glass card
  const renderCard = (label: string, icon: string, settingKey: string, value: number) => {
    const isActive = value === 1;

    return (
      <TouchableOpacity 
        style={[styles.card, isActive && styles.cardActive, disabled && styles.cardDisabled]}
        onPress={() => onToggleSetting(settingKey, value)}
        disabled={disabled}
        activeOpacity={0.7}
      >
        <MaterialCommunityIcons 
          name={icon as any} 
          size={28} 
          color={isActive ? COLORS.text : COLORS.textMuted} 
          style={{ marginBottom: 10 }}
        />
        <Text style={[styles.label, isActive && styles.labelActive]}>{label}</Text>
        <Text style={[styles.stateText, isActive && styles.stateTextActive]}>
          {isActive ? 'ON' : 'OFF'}
        </Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.grid}>
      {renderCard("Motion Detection", "motion-sensor", "motion_detection_enabled", settings?.motion_detection_enabled || 0)}
      {renderCard("Sound Analysis", "waveform", "sound_analysis_enabled", settings?.sound_analysis_enabled || 0)}
      {renderCard("Push Alerts", "bell", "notifications_enabled", settings?.notifications_enabled || 0)}
      {renderCard("Siren Alarm", "volume-high", "alarm_enabled", settings?.alarm_enabled || 0)}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    width: '100%',
    gap: 12,
    marginBottom: 20,
  },
  card: {
    width: '48%',
    backgroundColor: 'rgba(26, 25, 45, 0.6)',
    borderRadius: SIZES.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'flex-start',
  },
  cardActive: {
    backgroundColor: 'rgba(77, 67, 229, 0.2)', // Purple glow
    borderColor: COLORS.primary,
  },
  cardDisabled: {
    opacity: 0.4,
  },
  label: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 18,
  },
  labelActive: {
    color: COLORS.text,
  },
  stateText: {
    color: COLORS.textMuted,
    fontSize: 10,
    fontWeight: 'bold',
    marginTop: 4,
  },
  stateTextActive: {
    color: COLORS.primary,
  }
});