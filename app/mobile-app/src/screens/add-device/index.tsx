// src/screens/add-device/index.tsx
import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { MaterialCommunityIcons, Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';
import { styles } from './styles';

export default function SelectDeviceTypeScreen() {
  const router = useRouter();

  const deviceTypes = [
    {
      id: 'HUB',
      name: 'Smart Hub',
      description: 'The central brain of your smart home. Required to connect Smart Switches.',
      icon: 'router-wireless',
      color: COLORS.primary,
      route: '/add-device/hub-setup' 
    },
    {
      id: 'RELAY',
      name: 'Smart Switch',
      description: 'Control your lights and appliances remotely. Requires a paired Hub.',
      icon: 'power-socket-us',
      color: COLORS.warning,
      route: '/add-device/simple-setup?type=RELAY' 
    },
    {
      id: 'MOTION',
      name: 'Motion Sensor',
      description: 'Detect movement to trigger alarms or automate your home.',
      icon: 'motion-sensor',
      color: COLORS.success,
      route: '/add-device/simple-setup?type=MOTION' 
    }
  ];

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.headerText}>What would you like to set up?</Text>
      <Text style={styles.subHeaderText}>Select the type of device you want to add to your home.</Text>

      <View style={styles.cardContainer}>
        {deviceTypes.map((device) => (
          <TouchableOpacity 
            key={device.id} 
            style={styles.card} 
            activeOpacity={0.7}
            onPress={() => router.push(device.route as any)}
          >
            <View style={[styles.iconBox, { backgroundColor: `${device.color}15` }]}>
              <MaterialCommunityIcons name={device.icon as any} size={32} color={device.color} />
            </View>
            
            <View style={styles.textContainer}>
              <Text style={styles.cardTitle}>{device.name}</Text>
              <Text style={styles.cardDesc}>{device.description}</Text>
            </View>

            <Ionicons name="chevron-forward" size={24} color={COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}