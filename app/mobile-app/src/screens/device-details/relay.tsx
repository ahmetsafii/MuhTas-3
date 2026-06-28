// src/screens/device-details/relay.tsx
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Toast from 'react-native-toast-message';

import DeviceHeader from '../../components/devices/DeviceHeader';
import PowerChart from '../../components/devices/PowerChart';
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

const fmt = (v: any, d = 1) => {
  const n = parseFloat(v);
  return isNaN(n) ? '0' : n.toLocaleString(undefined, { maximumFractionDigits: d });
};

export default function RelayView({ device }: { device: any }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [power, setPower] = useState<any>(null);
  const [isRelayOn, setIsRelayOn] = useState(device.relay_state === 1 || device.relay_state === 'ON');
  const [isPinned, setIsPinned] = useState(device.is_pinned || false);
  const [isToggling, setIsToggling] = useState(false);
  const [isPinning, setIsPinning] = useState(false);

  // Fetch this relay's latest power + energy summary
  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.telemetry.getLatest(device.id);
        if (active) setPower(res.data); // { power, voltage, current, thisMonth, dailyAvg }
      } catch (e) {
        console.error('Failed to fetch relay power:', e);
      }
    })();
    return () => { active = false; };
  }, [device.id]);

  useEffect(() => {
    setIsRelayOn(device.relay_state === 1 || device.relay_state === 'ON');
    setIsPinned(device.is_pinned || false);
  }, [device.relay_state, device.is_pinned]);

  const handleToggleRelay = async () => {
    setIsToggling(true);
    const newState = isRelayOn ? 'OFF' : 'ON';
    const deviceName = device?.name || 'Device';
    try {
      await api.devices.updateDeviceState(device.id, { state: newState });
      setIsRelayOn(!isRelayOn);
    } catch (error: any) {
      Toast.show({
        type: 'warning',
        position: 'bottom',
        bottomOffset: 80,
        text1: 'Device Unreachable',
        text2: `${deviceName} is currently offline.`,
        visibilityTime: 3000,
        autoHide: true,
      });
    } finally {
      setIsToggling(false);
    }
  };

  const handleTogglePin = async () => {
    setIsPinning(true);
    const deviceName = device?.name || 'Device';
    try {
      if (isPinned) {
        await api.home.removeRelayFromHome(device.id);
        setIsPinned(false);
      } else {
        await api.home.addRelayToHome(device.id);
        setIsPinned(true);
      }
    } catch (error: any) {
      Toast.show({
        type: 'warning',
        position: 'bottom',
        bottomOffset: 80,
        text1: 'Action Failed',
        text2: `Could not update pin status for ${deviceName}.`,
        visibilityTime: 3000,
        autoHide: true,
      });
    } finally {
      setIsPinning(false);
    }
  };

  const currentDraw = isRelayOn ? fmt(power?.power, 1) : '0';

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <DeviceHeader
        device={device}
        onEdit={() => router.push(`/device-settings/${device.id}` as any)}
      />

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>

        {/* --- HERO POWER CONTROL --- */}
        <View style={styles.heroCard}>
          <View style={[styles.statusPill, isRelayOn ? styles.statusPillOn : styles.statusPillOff]}>
            <View style={[styles.statusDot, { backgroundColor: isRelayOn ? COLORS.success : COLORS.textMuted }]} />
            <Text style={[styles.statusPillText, { color: isRelayOn ? COLORS.success : COLORS.textMuted }]}>
              {isRelayOn ? 'ON' : 'OFF'}
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.powerButton,
              isRelayOn ? styles.powerButtonOn : styles.powerButtonOff,
              isToggling && styles.powerButtonDisabled,
            ]}
            onPress={handleToggleRelay}
            disabled={isToggling}
            activeOpacity={0.85}
          >
            {isToggling ? (
              <ActivityIndicator color="#FFF" size="large" />
            ) : (
              <MaterialCommunityIcons name="power" size={56} color="#FFF" />
            )}
          </TouchableOpacity>

          <Text style={styles.powerStatusText}>
            {isToggling ? 'Switching…' : isRelayOn ? 'Tap to turn off' : 'Tap to turn on'}
          </Text>
        </View>

        {/* --- PIN BUTTON --- */}
        <TouchableOpacity
          style={[styles.pinButton, isPinned && styles.pinButtonActive]}
          onPress={handleTogglePin}
          disabled={isPinning}
          activeOpacity={0.8}
        >
          {isPinning ? (
            <ActivityIndicator color={isPinned ? '#FFF' : COLORS.primary} size="small" />
          ) : (
            <>
              <Ionicons name={isPinned ? 'pin' : 'pin-outline'} size={18} color={isPinned ? '#FFF' : COLORS.primary} />
              <Text style={[styles.pinText, isPinned && styles.pinTextActive]}>
                {isPinned ? 'Pinned to Home' : 'Pin to Home Dashboard'}
              </Text>
            </>
          )}
        </TouchableOpacity>

        {/* --- STAT TILES --- */}
        <View style={styles.statsGrid}>
          <View style={styles.statCard}>
            <View style={[styles.iconBubble, { backgroundColor: 'rgba(243, 156, 18, 0.15)' }]}>
              <Ionicons name="flash" size={15} color={COLORS.warning} />
            </View>
            <Text style={styles.statValue}>{currentDraw}<Text style={styles.statUnit}> W</Text></Text>
            <Text style={styles.statLabel}>Current Draw</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconBubble, { backgroundColor: 'rgba(32, 138, 239, 0.15)' }]}>
              <Ionicons name="calendar-outline" size={15} color={COLORS.primary} />
            </View>
            <Text style={styles.statValue}>{fmt(power?.thisMonth, 1)}<Text style={styles.statUnit}> kWh</Text></Text>
            <Text style={styles.statLabel}>This Month</Text>
          </View>

          <View style={styles.statCard}>
            <View style={[styles.iconBubble, { backgroundColor: 'rgba(46, 204, 113, 0.15)' }]}>
              <Ionicons name="trending-up-outline" size={15} color={COLORS.success} />
            </View>
            <Text style={styles.statValue}>{fmt(power?.dailyAvg, 1)}<Text style={styles.statUnit}> kWh</Text></Text>
            <Text style={styles.statLabel}>Daily Avg</Text>
          </View>
        </View>

        {/* --- CONSUMPTION CHART --- */}
        <View style={styles.chartCard}>
          <Text style={styles.sectionTitle}>Consumption History</Text>
          <PowerChart deviceId={device.id} />
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SIZES.padding, paddingBottom: 40 },

  // --- HERO ---
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    paddingVertical: 28,
    paddingHorizontal: 20,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
    alignItems: 'center',
  },
  statusPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 5,
    paddingHorizontal: 12,
    borderRadius: 20,
    marginBottom: 24,
  },
  statusPillOn: { backgroundColor: 'rgba(46, 204, 113, 0.12)' },
  statusPillOff: { backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  statusDot: { width: 7, height: 7, borderRadius: 4 },
  statusPillText: { fontSize: 12, fontWeight: '800', letterSpacing: 0.5 },

  powerButton: {
    width: 120,
    height: 120,
    borderRadius: 60,
    justifyContent: 'center',
    alignItems: 'center',
    elevation: 6,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
  },
  powerButtonOn: { backgroundColor: COLORS.success, shadowColor: COLORS.success },
  powerButtonOff: { backgroundColor: COLORS.danger, shadowColor: COLORS.danger },
  powerButtonDisabled: { opacity: 0.6 },
  powerStatusText: { marginTop: 16, fontSize: 14, color: COLORS.textMuted, fontWeight: '600' },

  // --- PIN ---
  pinButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: `${COLORS.primary}10`,
    paddingVertical: 14,
    borderRadius: 14,
    gap: 8,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: `${COLORS.primary}20`,
  },
  pinButtonActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pinText: { color: COLORS.primary, fontWeight: '700', fontSize: 14 },
  pinTextActive: { color: '#FFF' },

  // --- STAT TILES ---
  statsGrid: { flexDirection: 'row', gap: 10, marginBottom: 20 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBubble: {
    width: 30,
    height: 30,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: { color: COLORS.text, fontSize: 18, fontWeight: '800', marginBottom: 2 },
  statUnit: { fontSize: 11, color: COLORS.textMuted, fontWeight: '500' },
  statLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: '500' },

  // --- CHART ---
  chartCard: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 12 },
});