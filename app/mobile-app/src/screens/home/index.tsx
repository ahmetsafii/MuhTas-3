// src/screens/home/index.tsx
import { useFocusEffect } from 'expo-router';
import React, { useCallback, useRef, useState } from 'react';
import {
  ActivityIndicator,
  NativeScrollEvent,
  NativeSyntheticEvent,
  RefreshControl,
  ScrollView,
  StyleSheet,
  View
} from 'react-native';

// Import Context, API, and Theme
import { useAuth } from '../../context/AuthContext';
import { useTabBar } from '../../context/TabBarContext';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';

// Import the new Telemetry Hook
import { useHomeTelemetry } from '../../hooks/useHomeTelemetry';

// Import Styles
import { styles } from './styles';

// Import Components
import AiFeedbackModal from '../../components/modals/AiFeedbackModal';
import AirQualityDashboard from './components/AirQualityDashboard';
import ControlCenter from './components/ControlCenter';
import HomeHeader from './components/HomeHeader';
import PowerDashboard from './components/PowerDashboard';

export default function HomeScreen() {
  const { user } = useAuth();
  const { isTabBarVisible, setTabBarVisible } = useTabBar(); 
  
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // AI Feedback States
  const [pendingAiEvents, setPendingAiEvents] = useState<any[]>([]);
  const [showAiModal, setShowAiModal] = useState(false);
  const [homeEnergy, setHomeEnergy] = useState<any>(null);

  const fetchDashboard = async () => {
    try {
      console.log("SENDING REQUESTS: Fetching Dashboard and AI Events...");

      const [dashboardRes, aiRes, energyRes] = await Promise.all([
        api.home.getDashboard(),
        api.security.getPendingAiEvents(),
        api.telemetry.getHomeEnergy()
      ]);

      setHomeEnergy(energyRes.data); 
      setDashboardData(dashboardRes);

      if (aiRes?.success && aiRes?.data?.length > 0) {
        console.log(aiRes);
        setPendingAiEvents(aiRes.data);
        setShowAiModal(true);
      }
    } catch (error) {
      console.error("DASHBOARD FETCH ERROR:", error);
    }
  };

  const lastScrollY = useRef(0);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentY = event.nativeEvent.contentOffset.y;
    
    if (currentY <= 0) {
      if (!isTabBarVisible) setTabBarVisible(true);
      lastScrollY.current = currentY; 
      return;
    }

    const difference = currentY - lastScrollY.current;

    if (difference > 15 && isTabBarVisible) {
      setTabBarVisible(false);
      lastScrollY.current = currentY;
    } else if (difference < -15 && !isTabBarVisible) {
      setTabBarVisible(true);
      lastScrollY.current = currentY;
    }
  };

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const loadFocusData = async () => {
        setLoading(true);
        if (isActive) await fetchDashboard();
        if (isActive) setLoading(false);
      };
      loadFocusData();
      return () => { isActive = false; };
    }, [])
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchDashboard();
    setRefreshing(false);
  };

  // --- EXTRACT HUB INFO FOR MQTT ---
  const primaryHub = dashboardData?.primaryHub;
  const hubSerialNumber = primaryHub?.serial_number || null;
  const hasHub = !!primaryHub;

  console.log(dashboardData);

  // --- CONNECT TO MQTT TELEMETRY ---
  const { liveData, isMqttConnected } = useHomeTelemetry(hubSerialNumber);

  if (loading && !dashboardData) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  // --- DYNAMIC DATA MAPPING ---
  const favoriteRelays = dashboardData?.favoriteRelays?.map((relay: any) => ({
    id: relay.id,
    name: relay.name,
    icon: relay.icon, 
    state: relay.relay_state === 1 ? 'ON' : 'OFF'
  })) || [];

  const hasRelays = favoriteRelays.length > 0;

  return (
    <View style={styles.container}>
      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}       
        scrollEventThrottle={16}      
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
        }
      >
        {/* 🚨 UPDATED: Passing the security state & notification flags as props 🚨 */}
        <HomeHeader 
          armState={dashboardData?.security?.arm_state || dashboardData?.armState}
          hasSecurityEvent={dashboardData?.hasSecurityEvent || dashboardData?.hasActiveAlarm}
          hasUnreadNotifications={dashboardData?.unreadNotificationsCount > 0 || dashboardData?.hasUnreadNotifications}
        />

        {/* ENVIRONMENT SECTION */}
        <AirQualityDashboard 
          hasModule={hasHub} 
          hubName={primaryHub?.name} 
          hubId={primaryHub?.id}
          data={{
            // Prefer MQTT liveData, but fallback to DB data if MQTT hasn't connected yet
            live: liveData || dashboardData?.air || {} 
          }} 
        />

        {/* POWER USAGE SECTION */}
        <PowerDashboard 
          hasModule={hasRelays} 
          data={homeEnergy || {}} 
        />

        {/* CONTROL CENTER */}
        <ControlCenter 
          relays={favoriteRelays} 
        />
      </ScrollView>

      {/* MODAL OVERLAY */}
      {showAiModal && (
        <AiFeedbackModal 
          events={pendingAiEvents} 
          onFinished={() => setShowAiModal(false)} 
        />
      )}
    </View>
  );
}

const localStyles = StyleSheet.create({
  statusBanner: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'center', 
    paddingVertical: 8,
    marginBottom: 8
  },
  dot: { 
    width: 8, 
    height: 8, 
    borderRadius: 4, 
    marginRight: 8 
  },
  statusText: { 
    color: COLORS.textMuted, 
    fontSize: 12, 
    fontWeight: '600' 
  }
});