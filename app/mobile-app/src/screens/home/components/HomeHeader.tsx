// src/screens/home/components/HomeHeader.tsx
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router'; // <-- Added Expo Router
import React from 'react';
import { Image, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useAuth } from '../../../context/AuthContext';
import { COLORS, SIZES } from '../../../theme';

// Define the props so the parent screen can pass down the live data
interface HomeHeaderProps {
  armState?: 'ARMED_AWAY' | 'ARMED_HOME' | 'DISARMED';
  hasSecurityEvent?: boolean;
  hasUnreadNotifications?: boolean;
}

export default function HomeHeader({ 
  armState = 'DISARMED', 
  hasSecurityEvent = false, 
  hasUnreadNotifications = false 
}: HomeHeaderProps) {
  const { user } = useAuth();
  const router = useRouter(); 

  const firstName = user?.name ? user.name.split(' ')[0] : 'User';

  // --- Dynamic Security Shield Logic ---
  let shieldColor = COLORS.warning; // Default Yellow
  let shieldIcon: keyof typeof Ionicons.glyphMap = 'shield-outline';

  if (hasSecurityEvent) {
    shieldColor = COLORS.danger; // Red for an active event/alarm
    shieldIcon = 'shield-alert'; 
  } else if (armState === 'ARMED_AWAY' || armState === 'ARMED_HOME') {
    shieldColor = COLORS.success; // Green for armed & safe
    shieldIcon = 'shield-checkmark';
  }

  return (
    <View style={styles.container}>
      {/* LEFT SIDE: Avatar and Greeting */}
      <View style={styles.profileSection}>
        {user?.photo ? (
          <Image source={{ uri: user.photo }} style={styles.avatar} />
        ) : (
          <View style={[styles.avatar, styles.placeholderAvatar]}>
            <Ionicons name="person" size={20} color={COLORS.text} />
          </View>
        )}
        <View style={styles.textContainer}>
          <Text style={styles.greetingText}>Welcome Home,</Text>
          <Text style={styles.nameText}>{firstName}</Text>
        </View>
      </View>

      {/* RIGHT SIDE: Action Buttons */}
      <View style={styles.actionSection}>
        
        {/* Security Shield Button */}
        <TouchableOpacity 
          style={[styles.iconButton, { borderColor: shieldColor }]} 
          activeOpacity={0.7}
          onPress={() => router.push('/security')} // Route to Security
        >
          <Ionicons name={shieldIcon} size={22} color={shieldColor} />
        </TouchableOpacity>

        {/* Notification Bell Button */}
        <TouchableOpacity 
          style={styles.iconButton} 
          activeOpacity={0.7}
          onPress={() => router.push('/routines')} // Route to Notifications
        >
          <Ionicons name="notifications-outline" size={22} color={COLORS.text} />
          
          {/* Conditional Red Dot Badge */}
          {hasUnreadNotifications && (
            <View style={styles.badge} />
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 30,
    marginTop: 10,
  },
  profileSection: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    marginRight: 12,
  },
  placeholderAvatar: {
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  textContainer: {
    justifyContent: 'center',
  },
  greetingText: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginBottom: 2,
  },
  nameText: {
    color: COLORS.text,
    fontSize: 18,
    fontWeight: 'bold',
  },
  actionSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12, 
  },
  iconButton: {
    width: 44,
    height: 44,
    borderRadius: SIZES.radiusSm,
    backgroundColor: COLORS.card,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  badge: {
    position: 'absolute',
    top: 10,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: COLORS.danger,
    borderWidth: 1,
    borderColor: COLORS.card,
  }
});