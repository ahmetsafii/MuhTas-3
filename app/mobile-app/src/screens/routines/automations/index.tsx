// src/app/add-routine/automations/index.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../theme';

export default function SelectAutomationTypeScreen() {
  const router = useRouter();

  const automationTypes = [
    {
      id: 'auto_off_timer',
      name: 'Auto-Off Timer',
      description: 'Automatically turn off a device after it has been running for a set time.',
      icon: 'timer-sand',
      color: COLORS.primary,
    },
    {
      id: 'scheduled_action',
      name: 'Scheduled Action',
      description: 'Turn a device on or off at a specific time of day.',
      icon: 'clock-outline',
      color: COLORS.success,
    }
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.headerText}>What should happen?</Text>
      <Text style={styles.subHeaderText}>Choose how you want to automate your devices.</Text>

      <View style={styles.cardContainer}>
        {automationTypes.map((auto) => (
          <TouchableOpacity 
            key={auto.id} 
            style={styles.card} 
            activeOpacity={0.7}
            onPress={() => router.push(`/add-routine/automations/setup?type=${auto.id}`)}
          >
            <View style={[styles.iconBox, { backgroundColor: `${auto.color}15` }]}>
              <MaterialCommunityIcons name={auto.icon as any} size={32} color={auto.color} />
            </View>
            
            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>{auto.name}</Text>
              <Text style={styles.cardDesc}>{auto.description}</Text>
            </View>

            <Ionicons name="chevron-forward" size={24} color={COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { padding: SIZES.padding, paddingTop: 20 },
  headerText: { color: COLORS.text, fontSize: 24, fontWeight: 'bold', marginBottom: 8 },
  subHeaderText: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 30 },
  cardContainer: { gap: 16 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderRadius: SIZES.radiusMd, padding: 16, borderWidth: 1, borderColor: COLORS.border },
  iconBox: { width: 60, height: 60, borderRadius: 30, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  textContainer: { flex: 1, marginRight: 10 },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 4 },
  cardDesc: { color: COLORS.textMuted, fontSize: 12, lineHeight: 18 }
});