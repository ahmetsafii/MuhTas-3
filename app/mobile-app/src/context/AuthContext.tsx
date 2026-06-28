// src/context/AuthContext.tsx
import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { saveTokens, getTokens, clearTokens } from '../utils/storage';
import { GoogleSignin } from '@react-native-google-signin/google-signin';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../server/apiClient';

type AuthState = 'loading' | 'authenticated' | 'unauthenticated';

interface AuthContextType {
  authState: AuthState;
  user: any | null;
  
  // --- NEW PREMIUM & PREFERENCE STATES ---
  isPremium: boolean; 
  showPower: boolean; 
  togglePowerVisibility: (visible: boolean) => Promise<void>;
  refreshUser: () => Promise<void>; 
  // ---------------------------------------

  login: (tokens: { accessToken: string; refreshToken: string }, userData: any) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: ReactNode }) => {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [user, setUser] = useState<any | null>(null);
  
  // Local state for the Power Dashboard visibility (Defaults to true)
  const [showPower, setShowPower] = useState<boolean>(true);

  // Derived state: Automatically calculates premium status based on the user object
  const isPremium = !!user?.is_premium;

  // 1. App Startup: Verify tokens, fetch profile, and load local preferences
  useEffect(() => {
    const bootstrapAsync = async () => {
      try {
        // Load the local "Hide Power" preference
        const hidden = await AsyncStorage.getItem('@hide_power_dashboard');
        // If the key equals 'true', they hid it. Otherwise, show it.
        setShowPower(hidden !== 'true');

        const { accessToken, refreshToken } = await getTokens();
        
        // If we don't have tokens, immediately send them to login
        if (!accessToken || !refreshToken) {
          setAuthState('unauthenticated');
          return;
        }

        // We have tokens! Let's hit the /me endpoint.
        const response = await api.auth.getMe();
        console.log(response);
        if (response && response.user) {
          setUser(response.user); 
          setAuthState('authenticated'); 
        } else {
          throw new Error('Invalid user data received');
        }

      } catch (error) {
        console.error('Failed to verify session on startup:', error);
        await clearTokens();
        setUser(null);
        setAuthState('unauthenticated'); 
      }
    };

    bootstrapAsync();
  }, []);

  // --- NEW METHODS ---

  // Toggle the visibility of the Power Dashboard and save to phone storage
  const togglePowerVisibility = async (visible: boolean) => {
    setShowPower(visible);
    await AsyncStorage.setItem('@hide_power_dashboard', visible ? 'false' : 'true');
  };

  // Re-fetch the user data (Call this immediately after a user buys Premium!)
  const refreshUser = async () => {
    try {
      const response = await api.auth.getMe();
      if (response && response.user) {
        setUser(response.user);
      }
    } catch (error) {
      console.error('Failed to refresh user profile:', error);
    }
  };

  // -------------------

  // 2. Login function
  const login = async (tokens: { accessToken: string; refreshToken: string }, userData: any) => {
    await saveTokens(tokens.accessToken, tokens.refreshToken);
    setUser(userData);
    setAuthState('authenticated');
  };

  // 3. Logout function
  const logout = async () => {
    try {
      // 1. Revoke access forces Google to 'forget' this app, meaning 
      // the account picker WILL pop up on the next login attempt.
      try {
        await GoogleSignin.revokeAccess();
      } catch (e) {
        // We catch this silently just in case there was no access to revoke
      }

      // 2. Clear the local Google session on the device
      try {
        await GoogleSignin.signOut();
      } catch (e) {
        // We catch this silently just in case they were already signed out
      }
      
      // 3. Clear our app's custom backend tokens and state
      await clearTokens();
      setUser(null);
      setAuthState('unauthenticated');
      
    } catch (error) {
      console.error("Logout error:", error);
      // Failsafe: always clear local app state even if Google throws an error
      await clearTokens();
      setUser(null);
      setAuthState('unauthenticated');
    }
  };

  return (
    <AuthContext.Provider value={{ 
      authState, 
      user, 
      isPremium, 
      showPower, 
      togglePowerVisibility, 
      refreshUser,
      login, 
      logout 
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};