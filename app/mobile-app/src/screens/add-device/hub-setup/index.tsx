import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBLE } from '../../../hooks/useBLE';
import { COLORS, SIZES } from '../../../theme';

export default function HubScanScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { startScan, connectToDevice, isScanning, peripherals } = useBLE();

  useEffect(() => {
    startScan();
  }, []);

  const handleConnect = async (device: any) => {
    try {
      await connectToDevice(device);
      router.push({
        pathname: '/add-device/hub-setup/pairing',
        params: { deviceId: device.id }
      });
    } catch (error) {
      alert("Failed to connect to the Hub. Please try again.");
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top + 20, paddingBottom: insets.bottom }]}>
      <Text style={styles.title}>Looking for Hubs</Text>
      <Text style={styles.subtitle}>Make sure your Smart Hub is plugged into a power source.</Text>

      {isScanning && (
        <View style={styles.scanningHeader}>
          <ActivityIndicator color={COLORS.primary} size="small" />
          <Text style={styles.scanningText}>Searching nearby...</Text>
        </View>
      )}

      <FlatList
        data={peripherals}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          !isScanning ? (
            <View style={styles.emptyState}>
              <MaterialCommunityIcons name="bluetooth-off" size={48} color={COLORS.textMuted} />
              <Text style={styles.emptyText}>No hubs found.</Text>
              <TouchableOpacity style={styles.retryBtn} onPress={startScan}>
                <Text style={styles.retryBtnText}>Enable Bluetooth & Retry</Text>
              </TouchableOpacity>
            </View>
          ) : null
        }
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.card} onPress={() => handleConnect(item)} activeOpacity={0.7}>
            <View style={styles.iconBox}>
              <MaterialCommunityIcons name="router-wireless" size={26} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.cardTitle}>{item.name || item.advertising?.localName || 'Smart Hub'}</Text>
              <Text style={styles.cardDesc}>{item.id}</Text>
            </View>
            <MaterialCommunityIcons name="chevron-right" size={24} color={COLORS.textMuted} />
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background, paddingHorizontal: SIZES.padding },
  title: { color: COLORS.text, fontSize: 26, fontWeight: 'bold', marginBottom: 6 },
  subtitle: { color: COLORS.textMuted, fontSize: 15, marginBottom: 24, lineHeight: 22 },
  scanningHeader: { flexDirection: 'row', alignItems: 'center', marginBottom: 16, backgroundColor: 'rgba(77, 67, 229, 0.1)', padding: 12, borderRadius: 12 },
  scanningText: { color: COLORS.primary, marginLeft: 10, fontWeight: '600', fontSize: 14 },
  listContent: { gap: 12, paddingBottom: 20 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border },
  iconBox: { width: 48, height: 48, borderRadius: 24, backgroundColor: 'rgba(77, 67, 229, 0.15)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  cardTitle: { color: COLORS.text, fontSize: 16, fontWeight: '700' },
  cardDesc: { color: COLORS.textMuted, fontSize: 13, marginTop: 4 },
  emptyState: { alignItems: 'center', marginTop: 60 },
  emptyText: { color: COLORS.textMuted, fontSize: 16, marginTop: 12, marginBottom: 24 },
  retryBtn: { backgroundColor: COLORS.card, paddingHorizontal: 20, paddingVertical: 12, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border },
  retryBtnText: { color: COLORS.text, fontWeight: '600' }
});