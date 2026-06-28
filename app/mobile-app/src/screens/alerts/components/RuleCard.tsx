// src/screens/alerts/components/RuleCard.tsx
import React from 'react';
import { View, Text, StyleSheet, Switch, TouchableOpacity, Alert } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../theme';

interface RuleCardProps {
  title: string;
  subtitle: string;
  icon: string;
  isEnabled: boolean;
  onToggle: (newValue: boolean) => void;
  onDelete: () => void;
}

export default function RuleCard({ title, subtitle, icon, isEnabled, onToggle, onDelete }: RuleCardProps) {
  
  const handleDeletePrompt = () => {
    Alert.alert("Delete Rule", `Are you sure you want to delete "${title}"?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Delete", style: "destructive", onPress: onDelete }
    ]);
  };

  return (
    <View style={styles.card}>
      <View style={styles.iconContainer}>
        <MaterialCommunityIcons name={icon as any} size={28} color={isEnabled ? COLORS.primary : COLORS.textMuted} />
      </View>
      
      <View style={styles.textContainer}>
        <Text style={styles.title} numberOfLines={1}>{title}</Text>
        <Text style={styles.subtitle} numberOfLines={2}>{subtitle}</Text>
      </View>

      <View style={styles.actionsContainer}>
        <Switch 
          value={isEnabled} 
          onValueChange={onToggle} 
          trackColor={{ false: COLORS.border, true: COLORS.primary }}
          thumbColor="#FFF"
        />
        <TouchableOpacity onPress={handleDeletePrompt} style={styles.deleteBtn}>
          <MaterialCommunityIcons name="trash-can-outline" size={20} color={COLORS.danger} />
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 25, 45, 0.6)',
    borderRadius: SIZES.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    marginBottom: 12,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  textContainer: {
    flex: 1,
    marginRight: 10,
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
    lineHeight: 16,
  },
  actionsContainer: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    height: 48,
  },
  deleteBtn: {
    marginTop: 8,
    padding: 4,
  }
});