// src/screens/auth/index.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, Alert, TouchableOpacity, ImageBackground } from 'react-native';
import { GoogleSignin, isErrorWithCode, statusCodes } from '@react-native-google-signin/google-signin';
import { Ionicons } from '@expo/vector-icons';

// Import our modular pieces, API, Context, and Styles
import { styles } from './styles';
import { api } from '../../server/apiClient';
import { useAuth } from '../../context/AuthContext';

export default function LoginScreen() {
  const { login } = useAuth();
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    // Web Client ID from the VitalHome Firebase project
    GoogleSignin.configure({
      webClientId: '853512869087-s9fgsqmgch5s2ceig64i703qkahsu1vo.apps.googleusercontent.com', 
      offlineAccess: true,
    });
  }, []);

  const handleGoogleLogin = async () => {
    try {
      setLoading(true);
      await GoogleSignin.hasPlayServices();
      
      const response = await GoogleSignin.signIn();

      if (response.type === 'success') {
        const idToken = response.data.idToken;
        
        if (!idToken) throw new Error('Google ID Token is missing');

        console.log('Got Google Token, sending to custom backend...');
        
        // 1. Send the Google Token to your Node.js server
        const backendResponse = await api.auth.googleLogin(idToken);
        console.log('✅ Server Response:', backendResponse);

        // 2. If the server responds with tokens, log the user in via Context
        if (backendResponse && backendResponse.accessToken) {
          await login(
            { 
              accessToken: backendResponse.accessToken, 
              refreshToken: backendResponse.refreshToken 
            }, 
            backendResponse.user
          );
        } else {
          Alert.alert('Login Failed', 'Invalid response from server');
        }

      } else {
        console.log('Google Sign-In cancelled or failed:', response.type);
      }
      
    } catch (error: any) {
      if (isErrorWithCode(error)) {
        console.log('Google Auth Error Code:', error.code);
        if (error.code === statusCodes.SIGN_IN_CANCELLED) {
          console.log('User cancelled the login flow');
        } else if (error.code === statusCodes.IN_PROGRESS) {
          Alert.alert('Please wait', 'Sign in is already in progress');
        } else {
          Alert.alert('Google Login Failed', error.message);
        }
      } else {
        console.error('Backend or Unknown Error:', error);
        Alert.alert('Error', error.message || 'Could not connect to the server.');
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <ImageBackground 
      // Pointing to your assets folder at the root of the project
      source={require('../../../assets/images/login.png')} 
      style={styles.backgroundImage}
      resizeMode="cover"
    >
      {/* The overlay gives a dark, blurred effect to make text and buttons readable */}
      <View style={styles.overlay}>
        
        <View style={styles.contentContainer}>
          <View style={styles.header}>
            <Text style={styles.title}>VitalHome</Text>
            <Text style={styles.subtitle}>Smart living, simplified.</Text>
          </View>

          {/* The new Google-only login button */}
          <TouchableOpacity 
            style={[styles.googleButton, loading && styles.googleButtonDisabled]} 
            onPress={handleGoogleLogin}
            disabled={loading}
          >
            <Ionicons name="logo-google" size={24} color="#000" style={styles.googleIcon} />
            <Text style={styles.googleButtonText}>
              {loading ? 'Signing in...' : 'Continue with Google'}
            </Text>
          </TouchableOpacity>
        </View>

      </View>
    </ImageBackground>
  );
}