// src/screens/home/components/ControlCenter/index.tsx
import React, { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Toast from 'react-native-toast-message';
import { api } from '../../../../server/apiClient';
import SectionHeader from '../common/SectionHeader';
import NoRelayModule from './NoRelayModule';
import RelaySwitch from './RelaySwitch';

interface ControlCenterProps {
  relays: any[]; 
}

export default function ControlCenter({ relays: initialRelays }: ControlCenterProps) {
  const [relays, setRelays] = useState(initialRelays);
  
  // NEW: Track which specific relays are currently loading by their ID
  const [loadingIds, setLoadingIds] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setRelays(initialRelays || []);
  }, [initialRelays]);

  const handleToggle = async (id: number, currentState: string) => {
    const newState = currentState === 'ON' ? 'OFF' : 'ON';

    // 1. Find the target relay so we can use its name in the error toast
    const targetRelay = relays.find(r => r.id === id);
    const deviceName = targetRelay ? targetRelay.name : 'Device';

    // 2. Show the loading spinner for this specific card
    setLoadingIds(prev => ({ ...prev, [id]: true }));

    try {
      // 3. Wait for the Hub and backend to confirm the action
      await api.devices.updateDeviceState(id, { state: newState });
      
      // 4. ONLY update the UI after a successful confirmation
      setRelays(prev => 
        prev.map(relay => relay.id === id ? { ...relay, state: newState } : relay)
      );
    } catch (error) {
      // 5. Show the modern, auto-disappearing yellow toast using the correct name
      Toast.show({
        type: 'warning',
        position: 'bottom',
        bottomOffset: 150,
        text1: 'Device Unreachable',
        text2: `${deviceName} is currently offline.`, 
        visibilityTime: 3000,
        autoHide: true,
      });
    } finally {
      // 6. Remove the loading spinner regardless of success or failure
      setLoadingIds(prev => ({ ...prev, [id]: false }));
    }
  };

  return (
    <View>
      <SectionHeader title="Control Center" />
      
      {!relays || relays.length === 0 ? (
        <NoRelayModule />
      ) : (
        <View style={styles.grid}>
          {relays.map((device) => (
            <RelaySwitch 
              key={device.id} 
              device={device} 
              onToggle={handleToggle}
              // NEW: Pass the loading state down to the card
              isLoading={!!loadingIds[device.id]} 
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
  }
});