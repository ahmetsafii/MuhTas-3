// src/app/add-routine/alerts/index.tsx
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../../theme';

export default function SelectAlertTypeScreen() {
  const router = useRouter();

  const alertTypes = [
    {
      id: 'low_battery',
      name: 'Low Battery Warning',
      description: 'Get notified when a device battery drops below a certain percentage.',
      icon: 'battery-alert',
      color: COLORS.danger,
    },
    {
      id: 'daily_energy_limit',
      name: 'Daily Energy Limit',
      description: 'Receive an alert when your daily power consumption exceeds a threshold.',
      icon: 'lightning-bolt',
      color: COLORS.warning,
    },
    {
      id: 'left_on_warning',
      name: 'Left On Warning',
      description: 'Get a reminder if a smart switch or light is left on for too long.',
      icon: 'timer-alert',
      color: COLORS.primary,
    },
    {
      id: 'iaq_warning',
      name: 'Air Quality Warning',
      description: 'Get notified when indoor air quality (IAQ) rises above a healthy level.',
      icon: 'air-filter',
      color: COLORS.success || '#2ecc71',
    } 
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.headerText}>What kind of alert?</Text>
      <Text style={styles.subHeaderText}>Choose the type of notification rule you want to create.</Text>

      <View style={styles.cardContainer}>
        {alertTypes.map((alert) => (
          <TouchableOpacity 
            key={alert.id} 
            style={styles.card} 
            activeOpacity={0.7}
            onPress={() => router.push(`/add-routine/alerts/setup?type=${alert.id}`)}
          >
            <View style={[styles.iconBox, { backgroundColor: `${alert.color}15` }]}>
              <MaterialCommunityIcons name={alert.icon as any} size={32} color={alert.color} />
            </View>
            
            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>{alert.name}</Text>
              <Text style={styles.cardDesc}>{alert.description}</Text>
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