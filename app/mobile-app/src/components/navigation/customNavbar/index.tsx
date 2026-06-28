// src/components/navigation/customNavbar/index.tsx
import React, { useEffect, useRef } from 'react';
import { View, TouchableOpacity, Text, Animated } from 'react-native'; 
import { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import styles from './styles';
import { useTabBar } from '../../../context/TabBarContext'; 

const CustomTabBar = ({ state, descriptors, navigation }: BottomTabBarProps) => {
  const insets = useSafeAreaInsets(); 
  const bottomPadding = insets.bottom > 0 ? insets.bottom + 10 : 25;
  
  const { isTabBarVisible } = useTabBar();
  const translateY = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(translateY, {
      toValue: isTabBarVisible ? 0 : 150, 
      duration: 300, 
      useNativeDriver: true, 
    }).start();
  }, [isTabBarVisible]);

  return (
    <Animated.View style={[styles.container, { bottom: bottomPadding, transform: [{ translateY }] }]}>
      <View style={styles.content}>
        {state.routes.map((route, index) => {
          const { options } = descriptors[route.key];
          const isFocused = state.index === index;

          const onPress = () => {
            const event = navigation.emit({
              type: 'tabPress',
              target: route.key,
              canPreventDefault: true,
            });

            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          const getIconName = () => {
            switch(route.name) {
              case 'index': return isFocused ? 'home' : 'home-outline';
              case 'devices': return isFocused ? 'hardware-chip' : 'hardware-chip-outline';
              case 'security': return isFocused ? 'shield-checkmark' : 'shield-checkmark-outline';
              
              // --- CHANGED THIS LINE ---
              // Route is now 'routines' (if you renamed it), and uses the lightning bolt icon!
              case 'routines': return isFocused ? 'flash' : 'flash-outline'; 
              
              case 'profile': return isFocused ? 'person' : 'person-outline';
              default: return 'help-outline';
            }
          };

          return (
            <TouchableOpacity
              key={route.key}
              onPress={onPress}
              style={styles.tabItem}
              activeOpacity={0.6}
            >
              <Ionicons 
                name={getIconName() as any} 
                size={24} 
                color={isFocused ? '#4d43e5' : 'rgba(255, 255, 255, 0.5)'} 
              />
              <Text style={[styles.tabLabel, isFocused && styles.tabLabelFocused]}>
                {options.title}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </Animated.View>
  );
};

export default CustomTabBar;