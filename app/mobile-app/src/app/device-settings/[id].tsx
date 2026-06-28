// src/app/device-settings/[id].tsx
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context'; // 1. Import Safe Area
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

export default function DeviceSettingsScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets(); // 2. Initialize Insets

  const [device, setDevice] = useState<any>(null);
  const [rooms, setRooms] = useState<any[]>([]);
  const [hubs, setHubs] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [roomId, setRoomId] = useState<number | null>(null);
  const [hubId, setHubId] = useState<number | null>(null);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const [roomsData, allDevices] = await Promise.all([
          api.rooms.getMyRooms(),
          api.devices.getMyDevices()
        ]);

        setRooms(roomsData);
        
        const deviceList = allDevices.data || allDevices;
        
        if (Array.isArray(deviceList)) {
          setHubs(deviceList.filter((d: any) => d.type === 'HUB'));

          const foundDevice = deviceList.find((d: any) => d.id.toString() === id?.toString());
          
          if (!foundDevice) {
             throw new Error("Device not found in device list.");
          }

          setDevice(foundDevice);
          
          setName(foundDevice.name);
          setRoomId(foundDevice.room_id);
          setHubId(foundDevice.parent_hub_id);
        }
      } catch (error) {
        console.error("Settings Load Error:", error);
        Alert.alert("Error", "Could not load device settings.");
        router.back();
      } finally {
        setIsLoading(false);
      }
    };
    
    if (id) {
      fetchData();
    }
  }, [id]);

  const handleSave = async () => {
    setIsSaving(true);
    try {
      await api.devices.updateDevice(Number(id), {
        name,
        room_id: roomId,
        parent_hub_id: hubId
      });
      Alert.alert("Success", "Device updated successfully.");
      router.back(); 
    } catch (error: any) {
      Alert.alert("Update Failed", error?.response?.data?.message || "Something went wrong.");
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      "Delete Device",
      "Are you sure you want to remove this device? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Delete", 
          style: "destructive",
          onPress: async () => {
            try {
              await api.devices.deleteDevice(Number(id));
              router.replace('/(tabs)'); 
            } catch (error: any) {
              Alert.alert("Delete Failed", error?.response?.data?.message || "Could not delete device.");
            }
          }
        }
      ]
    );
  };

  if (isLoading || !device) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      
      {/* 3. NEW FIXED HEADER WITH BACK BUTTON */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={28} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Device Settings</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* Name Input */}
        <View style={styles.section}>
          <Text style={styles.label}>Device Name</Text>
          <TextInput 
            style={styles.input}
            value={name}
            onChangeText={setName}
            placeholder="e.g. Living Room Lamp"
            placeholderTextColor={COLORS.textMuted}
          />
        </View>

        {/* Room Picker */}
        <View style={styles.section}>
          <Text style={styles.label}>Room</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
            {rooms.map(room => (
              <TouchableOpacity 
                key={room.id} 
                style={[styles.pill, roomId === room.id && styles.pillActive]}
                onPress={() => setRoomId(room.id)}
                activeOpacity={0.7}
              >
                <Text style={[styles.pillText, roomId === room.id && styles.pillTextActive]}>{room.name}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Hub Picker */}
        {device.type !== 'HUB' && (
          <View style={styles.section}>
            <Text style={styles.label}>Linked Hub</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
              {hubs.map(hub => (
                <TouchableOpacity 
                  key={hub.id} 
                  style={[styles.pill, hubId === hub.id && styles.pillActive]}
                  onPress={() => setHubId(hub.id)}
                  activeOpacity={0.7}
                >
                  <Text style={[styles.pillText, hubId === hub.id && styles.pillTextActive]}>{hub.name}</Text>
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        )}

        {/* Save Button */}
        <TouchableOpacity 
          style={[styles.saveBtn, isSaving && { opacity: 0.7 }]} 
          onPress={handleSave}
          disabled={isSaving}
          activeOpacity={0.8}
        >
          {isSaving ? <ActivityIndicator color="#fff" /> : <Text style={styles.saveBtnText}>Save Changes</Text>}
        </TouchableOpacity>

        {/* Danger Zone */}
        <View style={styles.dangerZone}>
          <Text style={styles.dangerTitle}>Danger Zone</Text>
          <TouchableOpacity style={styles.deleteBtn} onPress={handleDelete} activeOpacity={0.8}>
            <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
            <Text style={styles.deleteBtnText}>Delete Device</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  
  // Header Styles
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.padding,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderColor: 'rgba(255,255,255,0.05)',
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  headerTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  headerSpacer: { width: 40 }, // Balances out the back button to center the title

  content: { padding: SIZES.padding, paddingBottom: 100 }, // Extra padding at bottom for easy scrolling
  section: { marginBottom: 24 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 10, marginLeft: 4 },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 16, color: COLORS.text, fontSize: 16 },
  
  pill: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  pillTextActive: { color: COLORS.text },

  saveBtn: { backgroundColor: COLORS.primary, padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 10, shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.3, shadowRadius: 8, elevation: 5 },
  saveBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },

  dangerZone: { marginTop: 40, borderTopWidth: 1, borderColor: COLORS.border, paddingTop: 20 },
  dangerTitle: { color: COLORS.danger, fontSize: 14, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 15 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255, 59, 48, 0.1)', padding: 16, borderRadius: 12, gap: 8 },
  deleteBtnText: { color: COLORS.danger, fontSize: 16, fontWeight: 'bold' }
});