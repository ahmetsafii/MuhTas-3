// src/app/_layout.tsx
import { StripeProvider } from '@stripe/stripe-react-native';
import * as Notifications from 'expo-notifications';
import { Stack, useRouter, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import React, { useEffect } from 'react';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from '../context/AuthContext';
import { usePushNotifications } from '../hooks/usePushNotifications';

// --- TOAST IMPORTS ---
import Toast, { BaseToast } from 'react-native-toast-message';
import { COLORS } from '../theme';
// ---------------------

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

SplashScreen.preventAutoHideAsync();

// --- TOAST CONFIGURATION ---
const toastConfig = {
  warning: (props: any) => (
    <BaseToast
      {...props}
      style={{ 
        borderLeftColor: COLORS.warning || '#FFC107', 
        backgroundColor: COLORS.card || '#1E1E2D',    
        borderRadius: 8,
        width: '90%',
      }}
      contentContainerStyle={{ paddingHorizontal: 15 }}
      text1Style={{
        fontSize: 16,
        fontWeight: 'bold',
        color: COLORS.text || '#FFFFFF'
      }}
      text2Style={{
        fontSize: 14,
        color: COLORS.textMuted || '#A0A0A0'
      }}
    />
  )
};
// ---------------------------

// --- The Solid Navigation Bar Fix ---
function SolidNavigationBarBackground() {
  const insets = useSafeAreaInsets();
  if (insets.bottom === 0) return null;

  return (
    <View 
      style={{ 
        height: insets.bottom, 
        backgroundColor: '#000000', 
        position: 'absolute', 
        bottom: 0, 
        width: '100%',
        zIndex: 9999 
      }} 
    />
  );
}
// ------------------------------------------

function RootLayoutNav() {
  const { authState } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  usePushNotifications(authState === 'authenticated');

  useEffect(() => {
    // Fires when notification arrives while app is OPEN
    const receivedListener =
      Notifications.addNotificationReceivedListener(notification => {
        console.log('🔔 NOTIFICATION RECEIVED');
        console.log(JSON.stringify(notification, null, 2));
      });

    // Fires when user taps notification
    const responseListener =
      Notifications.addNotificationResponseReceivedListener(response => {
        console.log('👆 NOTIFICATION CLICKED');
        console.log(JSON.stringify(response, null, 2));

        const data = response.notification.request.content.data;
        console.log('📦 Notification Data:', data);

        // Example future logic:
        // if (data.alarmScreen === 'true') {
        //   router.push('/alarm');
        // }
      });

    return () => {
      receivedListener.remove();
      responseListener.remove();
    };
  }, []);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync('#121121');
  }, []);

  useEffect(() => {
    // 1. Don't do anything until auth finishes checking storage
    if (authState === 'loading') return;

    const inAuthGroup = segments[0] === '(auth)';
    
    // Check if the user is sitting on the initial loading screen ("/")
    const isRoot = segments.length === 0 || segments[0] === undefined || segments[0] === '';

    if (authState === 'authenticated') {
      // If logged in, and they are on the Login screen OR the initial Loading screen -> Go to Tabs!
      if (inAuthGroup || isRoot) {
        router.replace('/(tabs)');
      }
    } else if (authState === 'unauthenticated') {
      // If NOT logged in, and trying to access the app -> Go to Login!
      if (!inAuthGroup) {
        router.replace('/(auth)/login');
      }
    }

    SplashScreen.hideAsync();
  }, [authState, segments]);

  return (
    <>
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: '#121121' } }}>
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="index" />
        
        {/* ADD THESE EXPLICITLY TO THE ROOT STACK */}
        <Stack.Screen name="profile/support/index" options={{ title: 'Support' }} />
        <Stack.Screen name="profile/support/create" options={{ presentation: 'modal' }} />
        <Stack.Screen name="profile/support/[id]" options={{ title: 'Ticket' }} />
        <Stack.Screen name="profile/feedback/index" options={{ presentation: 'modal' }} />

        <Stack.Screen name="add-device" options={{ presentation: 'modal' }} />
        <Stack.Screen name="add-routine" options={{ presentation: 'modal' }} />
        <Stack.Screen name="device-details/[id]" />
        <Stack.Screen name="device-settings/[id]" options={{ presentation: 'modal', title: 'Device Settings' }} />

        <Stack.Screen name="premium/index" options={{ presentation: 'fullScreenModal', title: 'Upgrade to Pro' }} />
        <Stack.Screen name="premium/manage" options={{ presentation: 'card', title: 'Manage Subscription' }} />
      </Stack>
      
      <SolidNavigationBarBackground />
    </>
  );
}

export default function RootLayout() {
  return (
    <StripeProvider publishableKey="pk_test_51TEW7hKDgqRTED0R3XhvUTr2MOilUBAhsJUHsXowbgWJwtVYMgpSZ0d6yzfz59EMLYPxLWHrEnMDkPwP2DiQyzhH00ITFTICHM">
      <AuthProvider>
        <RootLayoutNav />
        {/* TOAST MOUNTED AT THE ROOT FOR GLOBAL ACCESS */}
        <Toast config={toastConfig} />
      </AuthProvider>
    </StripeProvider>
  );
}