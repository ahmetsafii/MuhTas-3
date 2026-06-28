import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

export default function ProfileScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  // Pulling our Premium and Visibility states!
  const { logout, isPremium, showPower, togglePowerVisibility } = useAuth(); 

  const [user, setUser] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchUserData();
  }, []);

  const fetchUserData = async () => {
    try {
      const response = await api.auth.getMe();
      if (response.success && response.user) {
        setUser(response.user);
      } else {
        setUser(response);
      }
    } catch (error) {
      console.error("Profile fetch error:", error);
      Alert.alert("Error", "Failed to sync profile data.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Logout", "Are you sure you want to sign out?", [
      { text: "Cancel", style: "cancel" },
      { text: "Logout", style: "destructive", onPress: () => logout() }
    ]);
  };

  const menuItems = [
    {
      title: 'Support Tickets',
      icon: 'ticket-outline',
      color: COLORS.primary,
      onPress: () => router.push('/profile/support'),
      desc: 'View and manage your technical requests'
    },
    {
      title: 'App Feedback',
      icon: 'chatbubble-ellipses-outline',
      color: COLORS.success,
      onPress: () => router.push('/profile/feedback'),
      desc: 'Rate us or report a minor bug'
    },
    {
      title: 'Account Settings',
      icon: 'person-outline',
      color: COLORS.textMuted,
      desc: 'Manage your personal information'
    }
  ];

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  const getInitials = (name: string) => {
    return name ? name.split(' ').map(n => n[0]).join('').toUpperCase().substring(0, 2) : '??';
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 120 }}>
        
        {/* HEADER / USER INFO */}
        <View style={styles.header}>
          <View style={styles.avatarPlaceholder}>
            <Text style={styles.avatarText}>{getInitials(user?.name || 'User')}</Text>
          </View>
          <Text style={styles.userName}>{user?.name || 'Guest User'}</Text>
          <Text style={styles.userEmail}>{user?.email || 'No email provided'}</Text>
        </View>

        {/* SUBSCRIPTION BANNER */}
        <View style={styles.subscriptionContainer}>
          <View style={[styles.subCard, isPremium && styles.subCardPremium]}>
            <View style={styles.subTextContainer}>
              <Text style={styles.subTitle}>
                {isPremium ? "Muhtas Pro" : "Free Plan"}
              </Text>
              <Text style={styles.subDesc}>
                {isPremium ? "Active Subscription" : "Upgrade to unlock all features"}
              </Text>
            </View>
            <TouchableOpacity 
              style={[styles.subBtn, isPremium && styles.subBtnPremium]}
              onPress={() => {
                if (isPremium) {
                  router.push('/premium/manage'); // We will build this next!
                } else {
                  router.push('/premium');
                }
              }}
            >
              <Text style={styles.subBtnText}>{isPremium ? "Manage" : "Upgrade"}</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* MENU OPTIONS */}
        <View style={styles.menuSection}>
          {menuItems.map((item, index) => (
            <TouchableOpacity 
              key={index} 
              style={styles.menuItem} 
              onPress={item.onPress}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBox, { backgroundColor: `${item.color}15` }]}>
                <Ionicons name={item.icon as any} size={22} color={item.color} />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>{item.title}</Text>
                <Text style={styles.menuDesc}>{item.desc}</Text>
              </View>
              <Ionicons name="chevron-forward" size={20} color={COLORS.border} />
            </TouchableOpacity>
          ))}
          
          {/* RESTORE POWER DASHBOARD (Only visible if they hid it and are Free) */}
          {!isPremium && !showPower && (
            <TouchableOpacity 
              style={styles.menuItem} 
              onPress={() => togglePowerVisibility(true)}
              activeOpacity={0.7}
            >
              <View style={[styles.iconBox, { backgroundColor: `${COLORS.success}15` }]}>
                <Ionicons name="flash-outline" size={22} color={COLORS.success} />
              </View>
              <View style={styles.menuText}>
                <Text style={styles.menuTitle}>Restore Power Dashboard</Text>
                <Text style={styles.menuDesc}>Show the energy usage section on Home</Text>
              </View>
              <Ionicons name="add" size={20} color={COLORS.success} />
            </TouchableOpacity>
          )}
        </View>

        {/* LOGOUT */}
        <TouchableOpacity style={styles.logoutBtn} onPress={handleLogout}>
          <Ionicons name="log-out-outline" size={20} color={COLORS.danger} />
          <Text style={styles.logoutText}>Log Out</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { alignItems: 'center', paddingVertical: 30, borderBottomWidth: 1, borderBottomColor: COLORS.card },
  avatarPlaceholder: { width: 80, height: 80, borderRadius: 40, backgroundColor: COLORS.primary, justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  avatarText: { color: 'white', fontSize: 28, fontWeight: 'bold' },
  userName: { color: COLORS.text, fontSize: 22, fontWeight: 'bold' },
  userEmail: { color: COLORS.textMuted, fontSize: 14, marginTop: 4 },
  
  subscriptionContainer: { paddingHorizontal: SIZES.padding, marginTop: 20 },
  subCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 20, borderRadius: SIZES.radiusMd, borderWidth: 1, borderColor: COLORS.border },
  subCardPremium: { borderColor: COLORS.primary, backgroundColor: 'rgba(77, 67, 229, 0.1)' },
  subTextContainer: { flex: 1 },
  subTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  subDesc: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  subBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  subBtnPremium: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.primary },
  subBtnText: { color: 'white', fontWeight: 'bold', fontSize: 13 },

  menuSection: { paddingHorizontal: SIZES.padding, marginTop: 15 },
  menuItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, padding: 16, borderRadius: SIZES.radiusMd, borderWidth: 1, borderColor: COLORS.border, marginBottom: 12 },
  iconBox: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 15 },
  menuText: { flex: 1 },
  menuTitle: { color: COLORS.text, fontSize: 16, fontWeight: '600' },
  menuDesc: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  
  logoutBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginHorizontal: SIZES.padding, marginTop: 20, gap: 8, padding: 18, borderRadius: SIZES.radiusMd, borderWidth: 1, borderColor: `${COLORS.danger}30` },
  logoutText: { color: COLORS.danger, fontWeight: '600', fontSize: 16 }
});