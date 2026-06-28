// src/screens/routines/index.tsx
import { useFocusEffect, useRouter } from 'expo-router';
import React, { useCallback, useState } from 'react';
import { ActivityIndicator, Alert, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';

// Global Imports
import PremiumGuard from '../../components/ui/PremiumGuard';
import { useAuth } from '../../context/AuthContext';
import { useScrollToHideNav } from '../../hooks/useScrollToHideNav';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';

// Local / Sibling Imports
import AutomationsTab from '../alerts/components/AutomationsTab';
import HistoryTab from '../alerts/components/HistoryTab';
import NotificationRulesTab from '../alerts/components/NotificationRulesTab';
import { styles } from './styles';

export default function RoutinesScreen() {
  const router = useRouter();
  const handleScroll = useScrollToHideNav();
  const { isPremium } = useAuth(); 

  const [activeTab, setActiveTab] = useState<'history' | 'notif_rules' | 'automations'>('history');

  const [history, setHistory] = useState<any>(null);
  const [notifRules, setNotifRules] = useState<any>(null);
  const [automations, setAutomations] = useState<any>(null);
  
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchAllData = async () => {
    if (!isPremium) {
      setLoading(false);
      return;
    }
    try {
      const [historyData, rulesData, automationsData] = await Promise.all([
        api.notifications.getHistory(),
        api.notifications.getRules(),
        api.automations.getAll()
      ]);
      setHistory(historyData);
      setNotifRules(rulesData);
      setAutomations(automationsData);
    } catch (error) {
      console.error("Error fetching alerts data:", error);
    }
  };

  useFocusEffect(
    useCallback(() => {
      let isActive = true;
      const loadFocusData = async () => {
        setLoading(true);
        if (isActive) await fetchAllData();
        if (isActive) setLoading(false);
      };
      loadFocusData();
      return () => { isActive = false; };
    }, [isPremium]) 
  );

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchAllData();
    setRefreshing(false);
  };

  const handleMarkAsRead = async (id: number) => {
    setHistory((prev: any) => ({
      ...prev,
      data: prev.data.map((h: any) => h.id === id ? { ...h, is_read: 1 } : h)
    }));
    try { await api.notifications.markAsRead(id); } catch (error) { console.error(error); }
  };

  // --- NEW: Clear History Handler ---
  const handleClearHistory = () => {
    Alert.alert(
      "Clear Inbox",
      "Are you sure you want to delete all notification history? This action cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        { 
          text: "Clear All", 
          style: "destructive", 
   onPress: async () => {
            try {
              // Optimistic UI Update: clear the list immediately
              setHistory({ success: true, data: [] });

              console.log("🚀 [DEBUG] Sending clear history request...");

              // Fire API Call
              const response = await api.notifications.clearHistory();

              console.log("✅ [DEBUG] Clear history server response:", response);
              
            } catch (error: any) {
              // --- COMPREHENSIVE ERROR LOGGING ---
              console.error("❌ [FETCH ERROR] Failed to clear history:");
              if (error.response) {
                // The server responded with a status code outside the 2xx range
                console.error("   -> Status:", error.response.status);
                console.error("   -> Data:", JSON.stringify(error.response.data, null, 2));
              } else if (error.request) {
                // The request was made but no response was received (Network issue)
                console.error("   -> Request sent, but no response received from server.");
              } else {
                // Something else happened while setting up the request
                console.error("   -> Error Message:", error.message);
              }

              Alert.alert("Error", "Failed to clear history.");
              fetchAllData(); // Revert on failure
            }
          }
        }
      ]
    );
  };

  const handleDeleteRule = async (id: number) => {
    setNotifRules((prev: any) => ({ ...prev, data: prev.data.filter((r: any) => r.id !== id) }));
    try { await api.notifications.deleteRule(id); }
    catch (e) { console.error(e); fetchAllData(); }
  };

  const handleToggleRule = async (id: number, isEnabled: boolean) => {
    setNotifRules((prev: any) => ({
      ...prev, data: prev.data.map((r: any) => r.id === id ? { ...r, is_enabled: isEnabled ? 1 : 0 } : r)
    }));
    try { await api.notifications.toggleRule(id, isEnabled); }
    catch (e) { console.error(e); fetchAllData(); }
  };

  const handleDeleteAutomation = async (id: number) => {
    setAutomations((prev: any) => ({ ...prev, data: prev.data.filter((a: any) => a.id !== id) }));
    try { await api.automations.delete(id); }
    catch (e) { console.error(e); fetchAllData(); }
  };

  const handleToggleAutomation = async (id: number, isEnabled: boolean) => {
    setAutomations((prev: any) => ({
      ...prev, data: prev.data.map((a: any) => a.id === id ? { ...a, is_enabled: isEnabled ? 1 : 0 } : a)
    }));
    try { await api.automations.toggle(id, isEnabled); }
    catch (e) { console.error(e); fetchAllData(); }
  };

  if (loading && !history && isPremium) {
    return (
      <View style={styles.centerContainer}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const TabButton = ({ title, tabKey }: { title: string, tabKey: typeof activeTab }) => {
    const isActive = activeTab === tabKey;
    return (
      <TouchableOpacity 
        style={[styles.tabButton, isActive && styles.tabButtonActive]}
        onPress={() => setActiveTab(tabKey)}
        activeOpacity={0.7}
      >
        <Text style={[styles.tabText, isActive && styles.tabTextActive]}>{title}</Text>
      </TouchableOpacity>
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.headerContainer}>
        <Text style={styles.headerTitle}>Routines & Alerts</Text>
        <View style={styles.tabSwitcher}>
          <TabButton title="History" tabKey="history" />
          <TabButton title="Alert Rules" tabKey="notif_rules" />
          <TabButton title="Automations" tabKey="automations" />
        </View>
      </View>

      <ScrollView 
        contentContainerStyle={styles.scrollContent}
        onScroll={handleScroll}       
        scrollEventThrottle={16}      
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />}
      >
        <PremiumGuard featureName="Advanced Routines & Alerts">
          {activeTab === 'history' && (
            <HistoryTab 
              historyData={history} 
              onMarkAsRead={handleMarkAsRead} 
              onClearAll={handleClearHistory} /* <-- Passed down here */
            />
          )}
          {activeTab === 'notif_rules' && (
            <NotificationRulesTab 
              rulesData={notifRules} 
              onToggle={handleToggleRule} 
              onDelete={handleDeleteRule}
              onAddPress={() => router.push('/add-routine/alerts')} 
            />
          )}
          {activeTab === 'automations' && (
            <AutomationsTab 
              automationsData={automations} 
              onToggle={handleToggleAutomation} 
              onDelete={handleDeleteAutomation}
              onAddPress={() => router.push('/add-routine/automations')} 
            />
          )}
        </PremiumGuard>
      </ScrollView>
    </View>
  );
}