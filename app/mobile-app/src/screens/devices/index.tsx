// src/screens/devices/index.tsx
import React, { useState, useCallback } from 'react';
import { View, ActivityIndicator, ScrollView, RefreshControl, Alert } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

// Imports
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';
import { useScrollToHideNav } from '../../hooks/useScrollToHideNav'; 
import { styles } from './styles';

// Separated Components (Notice the clean relative paths!)
import DevicesHeader from './components/DevicesHeader';
import RoomFilter from './components/RoomFilter';
import DeviceGrid from './components/DeviceGrid';
import AddRoomModal from './components/Modals/AddRoomModal';

export default function DevicesScreen() {
  const router = useRouter();
  const handleScroll = useScrollToHideNav(); 
  
  const [rooms, setRooms] = useState<any[]>([]);
  const [devices, setDevices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedRoomId, setSelectedRoomId] = useState<number | null>(null);
  
  const [isRoomModalVisible, setRoomModalVisible] = useState(false);

  const fetchDevicesAndRooms = async () => {
    try {
      const [roomsData, devicesData] = await Promise.all([
        api.rooms.getMyRooms(),
        api.devices.getMyDevices()
      ]);
      setRooms(roomsData);
      setDevices(devicesData);
    } catch (error) {
      console.error("Error fetching devices and rooms:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const loadFocusData = async () => {
        setLoading(true);
        if (isActive) await fetchDevicesAndRooms();
        if (isActive) setLoading(false);
      };
      loadFocusData();
      return () => { isActive = false; };
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDevicesAndRooms();
    setRefreshing(false);
  };

  const handleDevicePress = (device: any) => {
    router.push(`/device-details/${device.id}`);
  };
  
  const handleAddDevice = () => {
    router.push('/add-device'); 
  };
  
  const handleAddRoom = () => setRoomModalVisible(true);
  
  const saveNewRoom = async (roomName: string) => {
    try {
      await api.rooms.createRoom(roomName, "door"); 
      await fetchDevicesAndRooms(); 
    } catch (error) {
      Alert.alert("Error", "Could not create room. Please try again.");
      throw error; 
    }
  };

  const handleDeleteRoom = (room: any) => {
    Alert.alert("Delete Room", `Are you sure you want to delete "${room.name}"?`, [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Delete", style: "destructive",
        onPress: async () => {
          try {
            await api.rooms.deleteRoom(room.id);
            if (selectedRoomId === room.id) setSelectedRoomId(null);
            await fetchDevicesAndRooms();
          } catch (error) {
            Alert.alert("Error", "Could not delete the room.");
          }
        }
      }
    ]);
  };

  if (loading && rooms.length === 0 && devices.length === 0) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const filteredDevices = selectedRoomId === null 
    ? devices 
    : devices.filter(device => device.room_id === selectedRoomId);

  return (
    <View style={styles.container}>
      <DevicesHeader onAddDevice={handleAddDevice} />

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}       
        scrollEventThrottle={16}      
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <RoomFilter 
          rooms={rooms} 
          selectedRoomId={selectedRoomId} 
          onSelectRoom={setSelectedRoomId} 
          onAddRoom={handleAddRoom}
          onDeleteRoom={handleDeleteRoom} 
        />
        
        <DeviceGrid 
          devices={filteredDevices} 
          onDevicePress={handleDevicePress}
        />
      </ScrollView>

      <AddRoomModal 
        visible={isRoomModalVisible} 
        onClose={() => setRoomModalVisible(false)} 
        onAdd={saveNewRoom} 
      />
    </View>
  );
}