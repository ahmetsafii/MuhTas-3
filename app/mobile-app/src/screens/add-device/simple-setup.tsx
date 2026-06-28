// src/screens/add-device/simple-setup.tsx
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';
import { setupStyles as styles } from './simpleSetupStyles';

import SetupInputs from './components/SetupInputs';
import { HubPicker, IconPicker, RoomPicker } from './components/SetupPickers';

export default function SimpleSetupScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets(); 
  const { type } = useLocalSearchParams(); 

  const [serialNumber, setSerialNumber] = useState('');
  const [deviceName, setDeviceName] = useState('');
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  const [selectedHubId, setSelectedHubId] = useState<number | null>(null);
  
  const iconOptions = type === 'RELAY' 
    ? ['power-socket-us', 'lightbulb', 'television', 'fan', 'lamp'] 
    : ['motion-sensor', 'eye', 'run', 'walk', 'shield-home'];
  const [selectedIcon, setSelectedIcon] = useState<string>(iconOptions[0]);

  const [rooms, setRooms] = useState<any[]>([]);
  const [hubs, setHubs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // 1. Fetch Rooms and Hubs on load
  useEffect(() => {
    const fetchSetupData = async () => {
      try {
        // Fetch rooms and all devices concurrently
        const [fetchedRooms, allDevices] = await Promise.all([
          api.rooms.getMyRooms(),
          api.devices.getMyDevices()
        ]);
        
        setRooms(fetchedRooms);

        // Filter out just the Hubs
        const myHubs = allDevices.filter((d: any) => d.type === 'HUB');
        setHubs(myHubs);

        // Auto-select if there is only 1
        if (fetchedRooms.length > 0) setSelectedRoomId(fetchedRooms[0].id);
        if (myHubs.length === 1) setSelectedHubId(myHubs[0].id);

      } catch (error) {
        Alert.alert("Error", "Could not load rooms. Check your connection.");
      } finally {
        setIsLoading(false);
      }
    };
    fetchSetupData();
  }, []);

  const isFormValid = serialNumber.length > 5 && deviceName.length > 1 && selectedRoomId !== null && (type === 'HUB' || selectedHubId !== null);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      // 1. Construct the payload exactly as the backend expects
      const payload = {
        name: deviceName,
        type: type as string,
        serial_number: serialNumber,
        room_id: selectedRoomId,
        icon: selectedIcon,
        // Only pass parent_hub_id if it's NOT a Hub
        parent_hub_id: type === 'HUB' ? undefined : selectedHubId
      };

      // 2. Send the request to your backend (POST /)
      // Note: Make sure your api.devices object in apiClient.ts has this addDevice method
      await api.devices.addDevice(payload);

      // 3. Handle Success
      Alert.alert(
        "Device Added", 
        "Your device has been paired and added to your home successfully!",
        [
          { 
            text: "Done", 
            // Route the user back to the main dashboard/home screen
            onPress: () => router.push('/') 
          }
        ]
      );

    } catch (error: any) {
      // 4. Handle Errors (Extracting the specific message your backend sends)
      const errorMessage = error?.response?.data?.message 
        || error.message 
        || "Failed to pair device. Please try again.";
        
      Alert.alert("Setup Failed", errorMessage);
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.container} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView 
        // 🛠️ SAFE AREA FIX: Apply insets.top so it doesn't hit the status bar
        contentContainerStyle={[styles.scrollContent, { paddingTop: insets.top + 20, paddingBottom: 120 + insets.bottom }]} 
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.title}>Setup {type === 'RELAY' ? 'Smart Switch' : 'Motion Sensor'}</Text>
        <Text style={styles.subtitle}>Enter the details printed on the back of your device.</Text>

        <SetupInputs type={type as string} serialNumber={serialNumber} setSerialNumber={setSerialNumber} deviceName={deviceName} setDeviceName={setDeviceName} />
        <IconPicker options={iconOptions} selected={selectedIcon} onSelect={setSelectedIcon} />
        <RoomPicker rooms={rooms} selected={selectedRoomId} onSelect={setSelectedRoomId} />
        
        {/* Only show Hub picker if the device isn't a Hub itself */}
        {type !== 'HUB' && (
          <HubPicker hubs={hubs} selected={selectedHubId} onSelect={setSelectedHubId} />
        )}

      </ScrollView>

      <View style={[styles.floatingFooter, { bottom: Math.max(insets.bottom, 20) }]}>
        <TouchableOpacity 
          style={[styles.saveBtn, (!isFormValid || isSaving) && styles.saveBtnDisabled]} 
          onPress={handleSave} 
          disabled={!isFormValid || isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? <ActivityIndicator color={COLORS.text} /> : <Text style={styles.saveBtnText}>Connect Device</Text>}
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}