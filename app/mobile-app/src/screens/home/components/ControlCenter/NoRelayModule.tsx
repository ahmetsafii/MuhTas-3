// src/screens/home/components/ControlCenter/NoRelayModule.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../../theme';

export default function NoRelayModule() {
  return (
    <TouchableOpacity style={styles.card} activeOpacity={0.8}>
      <View style={styles.iconCircle}>
        <Ionicons name="apps-outline" size={24} color={COLORS.primary} />
      </View>
      <View style={styles.textContainer}>
        <Text style={styles.title}>No Favorite Devices</Text>
        <Text style={styles.subtitle}>Go to the Devices tab to pin your favorite switches here.</Text>
      </View>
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
    backgroundColor: 'rgba(77, 67, 229, 0.1)', // Light primary
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 15,
  },
  textContainer: { flex: 1 },
  title: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  subtitle: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18 },
});