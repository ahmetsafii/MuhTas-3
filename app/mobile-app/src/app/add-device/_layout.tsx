// src/app/add-device/_layout.tsx
import React from 'react';
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

export default function AddDeviceLayout() {
  const router = useRouter();

  return (
    <Stack 
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.background },
        headerTintColor: COLORS.text,
        headerShadowVisible: false, // Removes the ugly bottom border
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      <Stack.Screen 
        name="index" 
        options={{ 
          title: 'Add Device',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.push('/(tabs)/devices')} style={{ marginRight: 15 }}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
          )
        }} 
      />
      <Stack.Screen 
        name="simple-setup" 
        options={{ title: 'Setup Device' }} 
      />
      
      {/* FIXED: Tell Expo Router exactly which nested files to target */}
      <Stack.Screen 
        name="hub-setup/index" 
        options={{ headerShown: false }} 
      />
      <Stack.Screen 
        name="hub-setup/pairing" 
        options={{ headerShown: false }} 
      />
    </Stack>
  );
}