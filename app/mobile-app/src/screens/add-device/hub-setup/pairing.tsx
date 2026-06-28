import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useBLE } from '../../../hooks/useBLE';
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

export default function HubPairingScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { deviceId } = useLocalSearchParams<{ deviceId: string }>(); 
  const { writeCredentials, provisioningStatus, resetStatus } = useBLE();

  // Network & Registration State
  const [ssid, setSsid] = useState('');
  const [password, setPassword] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  
  // Room State
  const [rooms, setRooms] = useState<any[]>([]);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  
  // UI & Camera State
  const [isSending, setIsSending] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [isScannerVisible, setIsScannerVisible] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();

  // Fetch Rooms on Mount
  useEffect(() => {
    api.rooms.getMyRooms()
      .then((data) => {
        setRooms(data);
        if (data.length > 0) setSelectedRoomId(data[0].id);
      })
      .catch(() => console.log("Failed to load rooms"));
  }, []);

  // Watch Provisioning Status
  useEffect(() => {
    if (provisioningStatus === 'SUCCESS') registerDeviceToBackend();
    else if (provisioningStatus === 'FAIL') {
      setIsSending(false);
      Alert.alert("Connection Failed", "The Hub could not connect to your Wi-Fi.");
      resetStatus();
    }
  }, [provisioningStatus]);

  const registerDeviceToBackend = async () => {
    setIsRegistering(true);
    try {
      const payload = {
        name: deviceName,
        type: 'HUB',
        serial_number: serialNumber.trim().toUpperCase(),
        icon: 'router-wireless',
        room_id: selectedRoomId, 
        parent_hub_id: null      
      };
      await api.devices.addDevice(payload);
      setIsSending(false);
      setIsRegistering(false);
      Alert.alert("Success!", "Hub connected and registered.", [
        { text: "OK", onPress: () => router.replace('/(tabs)/devices') }
      ]);
      resetStatus();
    } catch (error: any) {
      setIsSending(false);
      setIsRegistering(false);
      Alert.alert("Registration Error", error.response?.data?.message || "Failed to register.");
      resetStatus();
    }
  };

  const handleProvision = async () => {
    if (!ssid || !password || !deviceName || !serialNumber || !selectedRoomId) {
      Alert.alert("Missing Info", "Please fill in all fields and select a room.");
      return;
    }
    setIsSending(true);
    try {
      const secretKey = "eed3edf6c2800c9f1058413a6f148b17"; 
      await writeCredentials(deviceId, secretKey, ssid, password);
    } catch (error) {
      setIsSending(false);
      Alert.alert("Error", "Failed to send credentials.");
    }
  };

  const handleOpenScanner = async () => {
    if (!cameraPermission?.granted) {
      const result = await requestCameraPermission();
      if (!result.granted) {
        Alert.alert("Permission Required", "Camera access is needed to scan QR codes.");
        return;
      }
    }
    setIsScannerVisible(true);
  };

  return (
    <View style={{ flex: 1, backgroundColor: COLORS.background }}>
      <ScrollView 
        contentContainerStyle={{ paddingTop: insets.top + 20, paddingBottom: insets.bottom + 100, paddingHorizontal: SIZES.padding }} 
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Setup Smart Hub</Text>
        <Text style={styles.subtitle}>Enter device details and Wi-Fi network.</Text>

        {/* --- DEVICE INFO --- */}
        <View style={styles.card}>
          <Text style={styles.label}>Device Name</Text>
          <TextInput 
            style={styles.input} placeholder="e.g. Living Room Hub"
            placeholderTextColor={COLORS.textMuted} value={deviceName} onChangeText={setDeviceName}
          />

          <Text style={styles.label}>Serial Number</Text>
          <View style={styles.qrInputWrapper}>
            <TextInput 
              style={[styles.input, { paddingRight: 50, marginBottom: 0 }]} 
              placeholder="e.g. 404CCAFFFE4B" placeholderTextColor={COLORS.textMuted}
              value={serialNumber} onChangeText={setSerialNumber} autoCapitalize="characters"
            />
            <TouchableOpacity style={styles.qrBtn} onPress={handleOpenScanner}>
              <MaterialCommunityIcons name="qrcode-scan" size={20} color={COLORS.primary} />
            </TouchableOpacity>
          </View>
        </View>

        {/* --- ROOM SELECTOR --- */}
        <View style={styles.card}>
          <Text style={styles.label}>Assign to Room</Text>
          {rooms.length === 0 ? (
            <Text style={{ color: COLORS.textMuted }}>No rooms found. Add one later.</Text>
          ) : (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {rooms.map(room => (
                <TouchableOpacity 
                  key={room.id} 
                  style={[styles.roomPill, selectedRoomId === room.id && styles.roomPillActive]}
                  onPress={() => setSelectedRoomId(room.id)}
                >
                  <Text style={[styles.roomPillText, selectedRoomId === room.id && { color: COLORS.text }]}>
                    {room.name}
                  </Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          )}
        </View>

        {/* --- NETWORK INFO --- */}
        <View style={styles.card}>
          <Text style={styles.label}>Wi-Fi Name (SSID)</Text>
          <TextInput 
            style={styles.input} placeholder="e.g. MyHomeNetwork"
            placeholderTextColor={COLORS.textMuted} value={ssid} onChangeText={setSsid}
          />
          <Text style={styles.label}>Wi-Fi Password</Text>
          <TextInput 
            style={[styles.input, { marginBottom: 0 }]} placeholder="Enter password"
            placeholderTextColor={COLORS.textMuted} secureTextEntry value={password} onChangeText={setPassword}
          />
        </View>
      </ScrollView>

      {/* --- FLOATING ACTION BUTTON --- */}
      <View style={[styles.floatingFooter, { bottom: Math.max(insets.bottom, 20) }]}>
        <TouchableOpacity 
          style={[styles.saveBtn, (isSending || isRegistering) && { opacity: 0.7 }]} 
          onPress={handleProvision} disabled={isSending || isRegistering}
        >
          {isSending || isRegistering ? (
            <ActivityIndicator color={COLORS.text} />
          ) : (
            <Text style={styles.saveBtnText}>Connect & Register Hub</Text>
          )}
        </TouchableOpacity>
      </View>

      {/* --- QR SCANNER MODAL --- */}
      <Modal visible={isScannerVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.cameraContainer}>
            <View style={styles.cameraHeader}>
              <Text style={styles.cameraTitle}>Scan Device QR</Text>
              <TouchableOpacity onPress={() => setIsScannerVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={30} color={COLORS.textMuted} />
              </TouchableOpacity>
            </View>
            <View style={styles.cameraFrame}>
              <CameraView 
                style={StyleSheet.absoluteFill} facing="back"
                onBarcodeScanned={({ data }) => {
                  setSerialNumber(data.trim().toUpperCase());
                  setIsScannerVisible(false);
                }}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              />
              <View style={styles.scanTarget} />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  title: { color: COLORS.text, fontSize: 26, fontWeight: 'bold', marginBottom: 6 },
  subtitle: { color: COLORS.textMuted, fontSize: 15, marginBottom: 24 },
  card: { backgroundColor: COLORS.card, padding: 20, borderRadius: 16, borderWidth: 1, borderColor: COLORS.border, marginBottom: 16 },
  label: { color: COLORS.text, fontSize: 13, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  input: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 16, color: COLORS.text, marginBottom: 20 },
  
  // QR Input
  qrInputWrapper: { position: 'relative' },
  qrBtn: { position: 'absolute', right: 8, top: 8, width: 40, height: 40, backgroundColor: 'rgba(77, 67, 229, 0.15)', borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  
  // Room Pills
  roomPill: { backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  roomPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  roomPillText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  
  // Footer
  floatingFooter: { position: 'absolute', left: SIZES.padding, right: SIZES.padding },
  saveBtn: { backgroundColor: COLORS.primary, paddingVertical: 18, borderRadius: 30, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 6, elevation: 8 },
  saveBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },
  
  // Modal
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cameraContainer: { width: '90%', height: 450, backgroundColor: COLORS.card, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  cameraHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, borderBottomWidth: 1, borderColor: COLORS.border },
  cameraTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  cameraFrame: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scanTarget: { width: 220, height: 220, borderWidth: 2, borderColor: COLORS.primary, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.1)' }
});