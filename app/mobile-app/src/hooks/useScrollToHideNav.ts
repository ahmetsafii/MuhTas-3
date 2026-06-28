// src/hooks/useScrollToHideNav.ts
import { useRef } from 'react';
import { NativeSyntheticEvent, NativeScrollEvent } from 'react-native';
import { useTabBar } from '../context/TabBarContext';

export function useScrollToHideNav() {
  const { isTabBarVisible, setTabBarVisible } = useTabBar();
  const lastScrollY = useRef(0);

  const handleScroll = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const currentY = event.nativeEvent.contentOffset.y;
    
    if (currentY <= 0) {
      if (!isTabBarVisible) setTabBarVisible(true);
      lastScrollY.current = currentY;
      return;
    }

    const difference = currentY - lastScrollY.current;

    if (difference > 15 && isTabBarVisible) {
      setTabBarVisible(false);
      lastScrollY.current = currentY;
    } else if (difference < -15 && !isTabBarVisible) {
      setTabBarVisible(true);
      lastScrollY.current = currentY;
    }
  };

  return handleScroll;
}