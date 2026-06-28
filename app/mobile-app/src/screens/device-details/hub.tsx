// src/screens/device-details/hub.tsx
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DeviceHeader from '../../components/devices/DeviceHeader';
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

import { useHomeTelemetry } from '../../hooks/useHomeTelemetry';
import HistoricalAirQuality from '../home/components/AirQualityDashboard/HistoricalAirQuality';
import LiveAirQuality from '../home/components/AirQualityDashboard/LiveAirQuality';

export default function HubView({ device }: { device: any }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const { liveData } = useHomeTelemetry(device.serial_number);

  // Whether this hub is currently the one feeding the Home air-quality dashboard.
  // NOTE: this relies on the device-details endpoint returning `is_main_hub`.
  // If it doesn't yet, the button just starts as "Pin" until tapped (see note below).
  const [isPinned, setIsPinned] = useState<boolean>(
    device?.is_main_hub === 1 || device?.is_main_hub === true
  );
  const [pinning, setPinning] = useState(false);

  const handlePinToHome = async () => {
    if (pinning || isPinned) return;
    try {
      setPinning(true);
      await api.home.selectMainHub(device.id);
      setIsPinned(true);
    } catch (err: any) {
      Alert.alert(
        'Could not pin to Home',
        err?.response?.data?.message || 'Something went wrong. Please try again.'
      );
    } finally {
      setPinning(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* The badge is now handled entirely inside DeviceHeader */}
      <DeviceHeader
        device={device}
        onEdit={() => router.push(`/device-settings/${device.id}` as any)}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* --- PIN AIR QUALITY TO HOME --- */}
        <TouchableOpacity
          style={[styles.pinButton, isPinned && styles.pinButtonActive]}
          onPress={handlePinToHome}
          disabled={pinning || isPinned}
          activeOpacity={0.8}
        >
          {pinning ? (
            <ActivityIndicator size="small" color={isPinned ? COLORS.white : COLORS.primary} />
          ) : (
            <>
              <Ionicons
                name={isPinned ? 'checkmark-circle' : 'pin'}
                size={18}
                color={isPinned ? COLORS.white : COLORS.primary}
                style={{ marginRight: 8 }}
              />
              <Text style={[styles.pinText, isPinned && styles.pinTextActive]}>
                {isPinned ? 'Pinned to Home' : 'Pin Air Quality to Home'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        <View style={{ marginTop: 20 }}>
          <LiveAirQuality data={liveData || {}} />
        </View>
        <View style={{ marginTop: 30 }}>
          <HistoricalAirQuality deviceId={device.id} />
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SIZES.padding, paddingBottom: 40 },

  // NOTE: assumes COLORS.primary and COLORS.white exist in your theme.
  // Swap them for your accent / on-accent tokens if they're named differently.
  pinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.primary,
    backgroundColor: 'transparent',
  },
  pinButtonActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pinText: { color: COLORS.primary, fontWeight: '600', fontSize: 15 },
  pinTextActive: { color: COLORS.white },
});