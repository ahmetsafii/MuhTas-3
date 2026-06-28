// src/screens/security/index.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, View } from 'react-native';

// Global Imports
import { useScrollToHideNav } from '../../hooks/useScrollToHideNav';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';

// Local Imports (Styles and Components)
import AiFeedbackModal from '../../components/modals/AiFeedbackModal';
import ArmButton from './components/ArmButton';
import EventFeed from './components/EventFeed';
import SecurityControls from './components/SecurityControls';

import { styles } from './styles';


export default function SecurityScreen() {
  const router = useRouter();
  const handleScroll = useScrollToHideNav();
  
  const [hasHub, setHasHub] = useState<boolean>(false);
  const [securitySettings, setSecuritySettings] = useState<any>(null);
  const [recentEvents, setRecentEvents] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [activeAiEvent, setActiveAiEvent] = useState<any[] | null>(null);

  const fetchSecurityData = async () => {
    try {
      const [devicesData, settingsData, eventsData] = await Promise.all([
        api.devices.getMyDevices(),
        api.security.getSettings(),
        api.security.getBreaches() 
      ]);

      const hubExists = devicesData.some((device: any) => device.type === 'HUB');
      setHasHub(hubExists);
      setSecuritySettings(settingsData);
      setRecentEvents(eventsData);
    } catch (error) {
      console.error("Error fetching security data:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const loadFocusData = async () => {
        setLoading(true);
        if (isActive) await fetchSecurityData();
        if (isActive) setLoading(false);
      };
      loadFocusData();
      return () => { isActive = false; };
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchSecurityData();
    setRefreshing(false);
  };

  // --- ACTIONS ---
  const handleToggleArm = async () => {
    if (!securitySettings) return;
    
    // Determine new state
    const isCurrentlyArmed = securitySettings.arm_state === 'ARMED_AWAY';
    const newState = isCurrentlyArmed ? 'DISARMED' : 'ARMED_AWAY';
    
    // 1. Optimistic UI Update (Instant visual feedback)
    setSecuritySettings({ ...securitySettings, arm_state: newState });

    // 2. Fire API call
    try {
      await api.security.setArmState(newState);
    } catch (error) {
      // Revert UI on failure
      setSecuritySettings({ ...securitySettings, arm_state: securitySettings.arm_state });
      Alert.alert("Error", "Could not change alarm state. Check your connection.");
    }
  };

  const handleToggleSetting = async (key: string, currentValue: number) => {
    if (!securitySettings) return;

    // Backend uses 1/0. Toggle the value.
    const newValue = currentValue === 1 ? 0 : 1;

    // 1. Optimistic UI Update
    setSecuritySettings({ ...securitySettings, [key]: newValue });

    // 2. Fire API call (Your backend expects true/false booleans for patching)
    try {
      await api.security.updateSettings({ [key]: newValue === 1 });
    } catch (error) {
      // Revert UI on failure
      setSecuritySettings({ ...securitySettings, [key]: currentValue });
      Alert.alert("Error", "Could not update setting.");
    }
  };

  const handleEventPress = (event: any) => {
    // Only open the modal if it's an AI sound AND it hasn't been rated yet (is_correct is null)
    if (event.event_type.startsWith('SOUND_') && event.audio_file_url) {
      
      if (event.is_correct !== null) {
        Alert.alert("Already Verified", "You have already provided feedback for this sound event.");
        return;
      }

      // Format the data to match what AiFeedbackModal expects
      const formattedForModal = {
        id: event.id,
        sound_type: event.raw_sound_type,
        confidence_score: event.confidence_score,
        audio_file_url: event.audio_file_url,
        created_at: event.created_at
      };
      
      // Pass as an array of 1, so the modal's existing logic works perfectly
      setActiveAiEvent([formattedForModal]); 
    }
  };

  const handleModalFinished = async () => {
    setActiveAiEvent(null);
    // Refresh feed to update the UI (so they don't click it and rate it twice)
    await fetchSecurityData(); 
  };

  if (loading && !securitySettings) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

return (
    <View style={styles.container}>
      
      {/* RENDER MODAL ONLY WHEN AN EVENT IS CLICKED */}
      {activeAiEvent && (
        <AiFeedbackModal 
          events={activeAiEvent} 
          onFinished={handleModalFinished} 
        />
      )}

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}       
        scrollEventThrottle={16}      
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Secure Your Home</Text>
        </View>
        
        <ArmButton 
          hasHub={hasHub} 
          armState={securitySettings?.arm_state} 
          onToggle={handleToggleArm} 
          onAddHub={() => router.push('/add-device')} 
        />

        <SecurityControls 
          settings={securitySettings} 
          onToggleSetting={handleToggleSetting} 
          disabled={!hasHub} 
        />

        <EventFeed 
          events={recentEvents} 
          onEventPress={handleEventPress} 
          onClear={(category) => {
            Alert.alert(
              "Clear Events", 
              `Are you sure you want to clear ${category.toLowerCase()} events? This will permanently delete the audio files.`,
              [
                { text: "Cancel", style: "cancel" },
                { 
                  text: "Clear", 
                  style: "destructive", 
                  onPress: async () => {
                     try {
                         await api.security.clearBreaches(category);
                         await fetchSecurityData(); // Refresh the feed
                     } catch (err) {
                         Alert.alert("Error", "Failed to clear events.");
                     }
                  } 
                }
              ]
            );
          }}
        />

      </ScrollView>
    </View>
  );
}