// src/screens/add-device/components/SetupInputs.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { BlurView } from 'expo-blur';
import { CameraView, useCameraPermissions } from 'expo-camera';
import React, { useState } from 'react';
import { Alert, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../theme';

interface SetupInputsProps {
  type: string | string[];
  serialNumber: string;
  setSerialNumber: (val: string) => void;
  deviceName: string;
  setDeviceName: (val: string) => void;
}

export default function SetupInputs({ type, serialNumber, setSerialNumber, deviceName, setDeviceName }: SetupInputsProps) {
  const [isScannerVisible, setIsScannerVisible] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();

  const handleOpenScanner = async () => {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        Alert.alert("Permission Required", "Camera access is needed to scan QR codes.");
        return;
      }
    }
    setIsScannerVisible(true);
  };

  const handleScan = ({ data }: { data: string }) => {
    // Basic cleanup: remove spaces or weird prefixes if your QR has them
    const cleanSN = data.trim().toUpperCase();
    setSerialNumber(cleanSN);
    setIsScannerVisible(false);
  };

  return (
    <View style={styles.section}>
      {/* --- SERIAL NUMBER WITH QR --- */}
      <Text style={styles.label}>Serial Number (SN)</Text>
      <View style={styles.inputWrapper}>
        <TextInput 
          style={styles.inputWithIcon}
          placeholder="e.g. 24587CE2CF1E"
          placeholderTextColor={COLORS.textMuted}
          value={serialNumber}
          onChangeText={setSerialNumber}
          autoCapitalize="characters"
        />
        <TouchableOpacity style={styles.qrBtn} onPress={handleOpenScanner}>
          <MaterialCommunityIcons name="qrcode-scan" size={22} color={COLORS.primary} />
        </TouchableOpacity>
      </View>

      {/* --- DEVICE NAME --- */}
      <Text style={styles.label}>Device Name</Text>
      <TextInput 
        style={styles.input}
        placeholder={type === 'RELAY' ? "e.g. Living Room Lamp" : "e.g. Kitchen Motion"}
        placeholderTextColor={COLORS.textMuted}
        value={deviceName}
        onChangeText={setDeviceName}
      />

      {/* --- QR SCANNER MODAL --- */}
      <Modal visible={isScannerVisible} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill} />
          <View style={styles.cameraContainer}>
            <View style={styles.cameraHeader}>
              <Text style={styles.cameraTitle}>Scan Device QR</Text>
              <TouchableOpacity onPress={() => setIsScannerVisible(false)}>
                <MaterialCommunityIcons name="close-circle" size={32} color="#FFF" />
              </TouchableOpacity>
            </View>
            <View style={styles.cameraFrame}>
              <CameraView 
                style={StyleSheet.absoluteFill} 
                facing="back"
                onBarcodeScanned={handleScan}
                barcodeScannerSettings={{ barcodeTypes: ["qr"] }}
              />
              {/* Fake Scan Overlay for UI */}
              <View style={styles.scanTarget} />
            </View>
            <Text style={styles.cameraHint}>Point the camera at the QR code on the device manual.</Text>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 24 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 8, marginLeft: 4 },
  inputWrapper: { position: 'relative', marginBottom: 20 },
  inputWithIcon: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 16, paddingRight: 60, color: COLORS.text },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 16, color: COLORS.text, marginBottom: 20 },
  qrBtn: { position: 'absolute', right: 12, top: 8, width: 36, height: 36, backgroundColor: 'rgba(77, 67, 229, 0.1)', borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
  
  // Modal Styles
  modalOverlay: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  cameraContainer: { width: '90%', height: 500, backgroundColor: COLORS.background, borderRadius: 24, overflow: 'hidden', borderWidth: 1, borderColor: COLORS.border },
  cameraHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 20, backgroundColor: COLORS.card, borderBottomWidth: 1, borderColor: COLORS.border },
  cameraTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  cameraFrame: { flex: 1, position: 'relative', justifyContent: 'center', alignItems: 'center' },
  scanTarget: { width: 200, height: 200, borderWidth: 3, borderColor: COLORS.primary, borderRadius: 16, backgroundColor: 'rgba(0,0,0,0.1)' },
  cameraHint: { color: COLORS.textMuted, textAlign: 'center', padding: 20, backgroundColor: COLORS.card }
});