import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { useEffect } from 'react';
import { Platform } from 'react-native';
import { api } from '../server/apiClient';

export function usePushNotifications(isAuthenticated: boolean) {
  useEffect(() => {
    if (!isAuthenticated) return;

    const registerForPushNotificationsAsync = async () => {
        console.log("🔍 [DEBUG] App Package Name:", Constants.expoConfig?.android?.package);
      if (Platform.OS === 'android') {
        // 1. Create the Default Channel
        await Notifications.setNotificationChannelAsync('default', {
          name: 'default',
          importance: Notifications.AndroidImportance.MAX,
        });

        // 2. Create the CRITICAL ALARM Channel (Matches your backend's ALARM_CHANNEL_ID)
        // Ensure you have an 'alarm.wav' file in your android/app/src/main/res/raw/ folder!
        await Notifications.setNotificationChannelAsync('critical-security-alarm', {
          name: 'Critical Security Alarms',
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 500, 200, 500],
          sound: 'alarm', 
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
      }

      if (Device.isDevice) {
        const { status: existingStatus } = await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;
        if (existingStatus !== 'granted') {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }
        
        if (finalStatus !== 'granted') return;

        // 🚨 THIS IS THE KEY: We get the NATIVE FCM Token
        const tokenData = await Notifications.getDevicePushTokenAsync();
        const fcmToken = tokenData.data;
        
        // 3. Send to your API
        await api.users.savePushToken({ 
          token: fcmToken, 
          deviceInfo: `${Device.manufacturer} ${Device.modelName}` 
        });
      }
    };

    registerForPushNotificationsAsync();
  }, [isAuthenticated]);
}