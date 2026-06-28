// src/app/add-routine/automations/setup.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // <-- IMPORT ADDED
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

export default function AutomationSetupScreen() {
  const router = useRouter();
  const { type } = useLocalSearchParams(); 
  const insets = useSafeAreaInsets(); // <-- HOOK ADDED

  const [devices, setDevices] = useState<any[]>([]);
  const [selectedDevice, setSelectedDevice] = useState<any>(null);
  
  const [ruleName, setRuleName] = useState('');
  const [triggerValue, setTriggerValue] = useState('');
  const [actionState, setActionState] = useState<'ON' | 'OFF'>('OFF');
  
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    const fetchDevices = async () => {
      try {
        const data = await api.devices.getMyDevices();
        const relays = data.filter((d: any) => d.type === 'RELAY');
        setDevices(relays);
        if (relays.length > 0) setSelectedDevice(relays[0]);
      } catch (error) {
        Alert.alert("Error", "Could not load devices.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchDevices();
  }, []);

  const handleSave = async () => {
    if (!selectedDevice || !ruleName || !triggerValue) return;
    
    setIsSaving(true);
    try {
      await api.automations.create({
        device_id: selectedDevice.id,
        name: ruleName,
        automation_type: type,
        trigger_value: triggerValue,
        action_state: actionState
      });
      
      router.push('/(tabs)/routines');
    } catch (error) {
      Alert.alert("Error", "Could not create automation.");
    } finally {
      setIsSaving(false);
    }
  };

  const floatingBottomPadding = insets.bottom > 0 ? insets.bottom + 15 : 25;

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      {isLoading ? (
        <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent}>
          
          <Text style={styles.title}>Configure Automation</Text>
          <Text style={styles.subtitle}>Tell your smart home what to do automatically.</Text>

          <View style={styles.section}>
            <Text style={styles.label}>Automation Name</Text>
            <TextInput 
              style={styles.input}
              placeholder="e.g. Turn off TV at night"
              placeholderTextColor={COLORS.textMuted}
              value={ruleName}
              onChangeText={setRuleName}
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>Select Device</Text>
            {devices.length === 0 ? (
              <Text style={{ color: COLORS.danger }}>No Smart Switches found.</Text>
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
            <Text style={styles.label}>Action to Perform</Text>
            <View style={{ flexDirection: 'row', gap: 10 }}>
              <TouchableOpacity style={[styles.pill, actionState === 'ON' && styles.pillActive, { flex: 1, alignItems: 'center' }]} onPress={() => setActionState('ON')}>
                <Text style={[styles.pillText, actionState === 'ON' && styles.pillTextActive]}>Turn ON</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.pill, actionState === 'OFF' && styles.pillActive, { flex: 1, alignItems: 'center' }]} onPress={() => setActionState('OFF')}>
                <Text style={[styles.pillText, actionState === 'OFF' && styles.pillTextActive]}>Turn OFF</Text>
              </TouchableOpacity>
            </View>
          </View>

          <View style={styles.section}>
            <Text style={styles.label}>
              {type === 'auto_off_timer' ? "Wait duration (Minutes)" : "Scheduled Time (HH:MM)"}
            </Text>
            <TextInput 
              style={styles.input}
              placeholder={type === 'auto_off_timer' ? "e.g. 120" : "e.g. 14:30"}
              placeholderTextColor={COLORS.textMuted}
              value={triggerValue}
              onChangeText={setTriggerValue}
            />
          </View>

        </ScrollView>
      )}

      {/* DYNAMIC SAFE AREA FOOTER */}
      <View style={[styles.footer, { bottom: floatingBottomPadding }]}>
        <TouchableOpacity 
          style={[styles.saveBtn, (!selectedDevice || !ruleName || !triggerValue || isSaving) && styles.saveBtnDisabled]} 
          onPress={handleSave} 
          disabled={!selectedDevice || !ruleName || !triggerValue || isSaving}
        >
          {isSaving ? <ActivityIndicator color={COLORS.text} /> : <Text style={styles.saveBtnText}>Save Automation</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SIZES.padding, paddingBottom: 130 }, // Padding for the floating button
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
  footer: { position: 'absolute', left: SIZES.padding, right: SIZES.padding }, // Removed hardcoded bottom
  saveBtn: { backgroundColor: COLORS.primary, paddingVertical: 18, borderRadius: 30, alignItems: 'center' },
  saveBtnDisabled: { opacity: 0.4 },
  saveBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' }
});