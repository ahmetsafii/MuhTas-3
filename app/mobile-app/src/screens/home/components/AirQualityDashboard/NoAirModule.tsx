// src/screens/home/components/AirQualityDashboard/NoAirModule.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../../theme';

export default function NoAirModule() {
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.8}>
      <View style={styles.iconCircle}>
        <Ionicons name="leaf-outline" size={24} color={COLORS.success} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title}>No Environment Sensor</Text>
        <Text style={styles.subtitle}>Tap here to add a sensor and monitor your home's air quality.</Text>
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
    borderStyle: 'dashed', // Dashed border makes it look like a dropzone/add area
  },
  iconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(80, 200, 120, 0.1)', // Light success color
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