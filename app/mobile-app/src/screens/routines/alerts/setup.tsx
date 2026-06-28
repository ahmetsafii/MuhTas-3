// src/app/add-routine/alerts/setup.tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // <-- IMPORT ADDED
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

export default function AlertSetupScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams(); 
  const insets = useSafeAreaInsets(); // <-- HOOK ADDED

  const [devices, setDevices] = useState<any[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  const [threshold, setThreshold] = useState('');
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);


  
  useEffect(() => {
    const fetchDevices = async () => {
      try {
        const data = await api.devices.getMyDevices();
        
        // FIXED: Only Hubs have batteries in this system!
        let availableDevices = data;
        if (type === 'low_battery' || type === 'iaq_warning') {
          availableDevices = data.filter((d: any) => d.type === 'HUB');
        } else {
          availableDevices = data.filter((d: any) => d.type === 'RELAY');
        }

        setDevices(availableDevices);
        if (availableDevices.length > 0) setSelectedDevice(availableDevices[0]);
      } catch (error) {
        Alert.alert("Error", "Could not load devices.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchDevices();
  }, [type]);

  const handleSave = async () => {
    if (!selectedDevice || !threshold) return;
    
    setIsSaving(true);
    try {
      await api.notifications.createRule({
        device_id: selectedDevice.id,
        device_type: selectedDevice.type === 'HUB' ? 'hub' : 'relay',
        rule_type: type,
        threshold_value: parseFloat(threshold)
      });
      
      router.push('/(tabs)/routines');
    } catch (error) {
      Alert.alert("Error", "Could not create alert rule.");
    } finally {
      setIsSaving(false);
    }
  };

  const getThresholdLabel = () => {
    if (type === 'low_battery') return "Alert when battery falls below (%)";
    if (type === 'daily_energy_limit') return "Alert when energy exceeds (kWh)";
    if (type === 'left_on_warning') return "Alert when left on for (Minutes)";
    if (type === 'iaq_warning') return "Alert when IAQ rises above";
    return "Threshold Value";
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // Calculate dynamic bottom padding for the floating button
  const floatingBottomPadding = insets.bottom > 0 ? insets.bottom + 15 : 25;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <Text style={styles.title}>Configure Alert</Text>
        <Text style={styles.subtitle}>Set up the conditions for your new notification.</Text>

        <View style={styles.section}>
          <Text style={styles.label}>Select Device</Text>
          {devices.length === 0 ? (
            <Text style={{ color: COLORS.danger }}>No compatible devices found for this alert type.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
              {devices.map(device => (
                <TouchableOpacity 
                  key={device.id} 
                  style={[styles.pill, selectedDevice?.id === device.id && styles.pillActive]}
                  onPress={() => setSelectedDevice(device)}
                >
                  <Text style={[styles.pillText, selectedDevice?.id === device.id && styles.pillTextActive]}>
                    {device.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        <View style={styles.section}>
          <Text style={styles.label}>{getThresholdLabel()}</Text>
          <TextInput 
            style={styles.input}
            placeholder="e.g. 20"
            placeholderTextColor={COLORS.textMuted}
            value={threshold}
            onChangeText={setThreshold}
            keyboardType="numeric"
          />
        </View>

      </ScrollView>

      {/* DYNAMIC SAFE AREA FOOTER */}
      <View style={[styles.footer, { bottom: floatingBottomPadding }]}>
        <TouchableOpacity 
          style={[styles.saveBtn, (!selectedDevice || !threshold || isSaving) && styles.saveBtnDisabled]} 
          onPress={handleSave} 
          disabled={!selectedDevice || !threshold || isSaving}
        >
          {isSaving ? <ActivityIndicator color={COLORS.text} /> : <Text style={styles.saveBtnText}>Save Alert Rule</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SIZES.padding, paddingBottom: 120 }, // Extra padding so it scrolls above the button
  title: { color: COLORS.text, fontSize: 24, fontWeight: 'bold', marginBottom: 8 },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginBottom: 30 },
  section: { marginBottom: 24 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 12 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: SIZES.radiusMd, color: COLORS.text, padding: 16, fontSize: 16 },
  horizontalScroll: { gap: 10 },
  pill: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  pillTextActive: { color: COLORS.text },
  footer: { position: 'absolute', left: SIZES.padding, right: SIZES.padding }, // Removed hardcoded bottom!
  saveBtn: { backgroundColor: COLORS.primary, paddingVertical: 18, borderRadius: 30, alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' }
});