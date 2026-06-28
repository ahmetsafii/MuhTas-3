// src/app/(tabs)/_layout.tsx
import { Tabs } from 'expo-router';
import React from 'react';
import CustomTabBar from '../../components/navigation/customNavbar';
import { TabBarProvider } from '../../context/TabBarContext';

export default function TabsLayout() {
  return (
    <TabBarProvider>
      <Tabs 
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{ 
          headerShown: false,
          sceneStyle: { backgroundColor: '#121121' } 
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="devices" options={{ title: 'Devices' }} />
        <Tabs.Screen name="security" options={{ title: 'Security' }} />
        
        {/* CHANGED FROM "notifications" TO "routines" */}
        <Tabs.Screen name="routines" options={{ title: 'Routines' }} />
        
        <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
      </Tabs>
    </TabBarProvider>
  );
}