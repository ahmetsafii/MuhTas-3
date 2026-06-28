// src/screens/home/components/common/SectionHeader.tsx
import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { COLORS } from '../../../../theme';

interface SectionHeaderProps {
  title: string;
  subtitle?: string; // <-- Add this line to accept the hub name
  rightComponent?: React.ReactNode; 
}

export default function SectionHeader({ title, subtitle, rightComponent }: SectionHeaderProps) {
  return (
    <View style={styles.container}>
      <View style={styles.textColumn}>
        <Text style={styles.title}>{title}</Text>
        {/* Render subtitle if it exists! */}
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {rightComponent}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 15,
    marginTop: 25,
  },
  textColumn: {
    justifyContent: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: 'bold',
  },
  subtitle: {
    color: COLORS.primary, // Make it pop with the primary purple/blue!
    fontSize: 12,
    marginTop: 2,
    fontWeight: '600',
  }
});