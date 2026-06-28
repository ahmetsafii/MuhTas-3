import { useLocalSearchParams } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, View } from 'react-native';
import HubView from '../../screens/device-details/hub';
import MotionView from '../../screens/device-details/motion';
import RelayView from '../../screens/device-details/relay';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';

export default function DeviceDetailRouter() {
  const { id } = useLocalSearchParams();
  const [device, setDevice] = useState<any>(null);
  const [loading, setLoading] = useState(true);

useEffect(() => {
  const fetchDevice = async () => {
    try {
      const res = await api.devices.getMyDevices(); 
      console.log("Devices Response:", res); // Debug to see the structure

      // Handle both { data: [...] } and directly [...]
      const deviceList = res.data || res;
      
      if (Array.isArray(deviceList)) {
        const found = deviceList.find((d: any) => d.id.toString() === id);
        setDevice(found);
      } else {
        console.error("Device list is not an array:", deviceList);
      }
    } catch (e) {
      console.error("Fetch device error:", e);
    } finally {
      setLoading(false);
    }
  };
  fetchDevice();
}, [id]);

useEffect(() => {
  const fetchDevice = async () => {
    try {
      const res = await api.devices.getMyDevices(); 
      console.log("Devices Response:", res); // Debug to see the structure

      // Handle both { data: [...] } and directly [...]
      const deviceList = res.data || res;
      
      if (Array.isArray(deviceList)) {
        const found = deviceList.find((d: any) => d.id.toString() === id);
        setDevice(found);
      } else {
        console.error("Device list is not an array:", deviceList);
      }
    } catch (e) {
      console.error("Fetch device error:", e);
    } finally {
      setLoading(false);
    }
  };
  fetchDevice();
}, [id]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: COLORS.background, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!device) return null;

  const type = device.type?.toUpperCase();

  if (type === 'RELAY' || type === 'POWER_SOCKET') return <RelayView device={device} />;
  if (type === 'MOTION') return <MotionView device={device} />;
  if (type === 'HUB') return <HubView device={device} />;

  return null;
}