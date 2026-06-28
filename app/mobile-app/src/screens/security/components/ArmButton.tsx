// src/screens/security/components/ArmButton.tsx
import React from 'react';
import { TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../../../theme';

interface ArmButtonProps {
  hasHub: boolean;
  armState: string; // e.g., "ARMED_AWAY" or "DISARMED"
  onToggle: () => void;
  onAddHub: () => void;
}

export default function ArmButton({ hasHub, armState, onToggle, onAddHub }: ArmButtonProps) {
  if (!hasHub) {
    return (
      <TouchableOpacity style={[styles.circle, styles.noHubCircle]} onPress={onAddHub} activeOpacity={0.8}>
        <MaterialCommunityIcons name="hubspot" size={48} color={COLORS.primary} />
        <Text style={styles.noHubText}>Add Hub to Enable Security</Text>
      </TouchableOpacity>
    );
  }

  const isArmed = armState === 'ARMED_AWAY' || armState === 'ARMED_HOME';

  return (
    <TouchableOpacity 
      style={[styles.circle, isArmed ? styles.armedCircle : styles.disarmedCircle]} 
      onPress={onToggle}
      activeOpacity={0.8}
    >
      <MaterialCommunityIcons 
        name={isArmed ? "shield-lock" : "shield-off"} 
        size={64} 
        color={isArmed ? COLORS.danger : COLORS.textMuted} 
      />
      <Text style={[styles.statusText, { color: isArmed ? COLORS.danger : COLORS.textMuted }]}>
        {isArmed ? 'ARMED' : 'DISARMED'}
      </Text>
      <Text style={styles.subText}>Tap to {isArmed ? 'Disarm' : 'Arm'}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  circle: {
    width: 220,
    height: 220,
    borderRadius: 110,
    justifyContent: 'center',
    alignItems: 'center',
    marginVertical: 30,
    borderWidth: 2,
  },
  disarmedCircle: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderColor: 'rgba(255, 255, 255, 0.1)',
  },
  armedCircle: {
    backgroundColor: 'rgba(231, 76, 60, 0.1)', // Light red tint
    borderColor: COLORS.danger, // Bright red border
    shadowColor: COLORS.danger,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.5,
    shadowRadius: 15,
    elevation: 10,
  },
  noHubCircle: {
    backgroundColor: 'rgba(77, 67, 229, 0.1)',
    borderColor: COLORS.primary,
    borderStyle: 'dashed',
  },
  statusText: {
    fontSize: 24,
    fontWeight: '900',
    marginTop: 10,
    letterSpacing: 2,
  },
  subText: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginTop: 4,
  },
  noHubText: {
    color: COLORS.primary,
    fontWeight: 'bold',
    marginTop: 10,
    textAlign: 'center',
    paddingHorizontal: 20,
  }
});