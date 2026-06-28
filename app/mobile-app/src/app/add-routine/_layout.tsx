// src/app/add-routine/_layout.tsx
import React from 'react';
import { Stack, useRouter } from 'expo-router';
import { TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

export default function AddRoutineLayout() {
  const router = useRouter();

  return (
    <Stack 
      screenOptions={{
        headerStyle: { backgroundColor: COLORS.background },
        headerTintColor: COLORS.text,
        headerShadowVisible: false,
        contentStyle: { backgroundColor: COLORS.background },
      }}
    >
      {/* ALERTS FLOW */}
      <Stack.Screen 
        name="alerts/index" 
        options={{ 
          title: 'New Alert Rule',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.push('/(tabs)/routines')} style={{ marginRight: 15 }}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
          )
        }} 
      />
      <Stack.Screen name="alerts/setup" options={{ title: 'Configure Alert' }} />

      {/* AUTOMATIONS FLOW */}
      <Stack.Screen 
        name="automations/index" 
        options={{ 
          title: 'New Automation',
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.push('/(tabs)/routines')} style={{ marginRight: 15 }}>
              <Ionicons name="close" size={28} color={COLORS.text} />
            </TouchableOpacity>
          )
        }} 
      />
      <Stack.Screen name="automations/setup" options={{ title: 'Configure Automation' }} />
    </Stack>
  );
}