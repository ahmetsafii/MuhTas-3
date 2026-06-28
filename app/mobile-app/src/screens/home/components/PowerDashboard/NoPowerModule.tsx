// src/screens/home/components/PowerDashboard/NoPowerModule.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../../theme';

export default function NoPowerModule() {
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.8}>
      <View style={styles.iconCircle}>
        <Ionicons name="flash-outline" size={24} color={COLORS.warning} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title}>No Power Modules</Text>
        <Text style={styles.subtitle}>Tap to add a smart relay and start tracking your energy usage.</Text>
      </View>
      <Ionicons name="add-circle" size={28} color={COLORS.primary} />
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: SIZES.padding,
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed', 
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(243, 156, 18, 0.1)', // Light warning (yellow/gold)
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  textContainer: {
    flex: 1,
  },
  title: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    lineHeight: 18,
  },
});