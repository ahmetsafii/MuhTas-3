// src/app/premium/index.tsx
import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useStripe } from '@stripe/stripe-react-native';

import { api } from '../../server/apiClient';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SIZES } from '../../theme';

export default function PremiumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { refreshUser } = useAuth(); // We will call this after successful payment!
  const { initPaymentSheet, presentPaymentSheet } = useStripe();

  const [selectedPlan, setSelectedPlan] = useState<'monthly' | 'yearly'>('yearly');
  const [isProcessing, setIsProcessing] = useState(false);

  const features = [
    "Unlimited Automation Rules",
    "Advanced Energy Analytics & History",
    "Priority Support Tickets",
  ];

  const handleSubscribe = async () => {
    setIsProcessing(true);
    try {
      // 1. Tell your backend to create the Stripe Subscription
      const response = await api.payments.subscribe(selectedPlan);

      if (!response.success) {
        Alert.alert("Error", "Could not initialize subscription.");
        setIsProcessing(false);
        return;
      }

      // 2. Initialize the native Stripe Payment Sheet
      const { error: initError } = await initPaymentSheet({
        merchantDisplayName: 'VitalHome Smart Home',
        customerId: response.customer,
        customerEphemeralKeySecret: response.ephemeralKey,
        paymentIntentClientSecret: response.paymentIntent,
        allowsDelayedPaymentMethods: true,
      });

      if (initError) {
        Alert.alert("Payment Error", initError.message);
        setIsProcessing(false);
        return;
      }

      // 3. Present the Payment Sheet to the user
      const { error: paymentError } = await presentPaymentSheet();

      if (paymentError) {
        // User cancelled or card failed
        if (paymentError.code !== 'Canceled') {
          Alert.alert("Payment Failed", paymentError.message);
        }
      } else {
        // SUCCESS! 
        Alert.alert("Welcome to Pro!", "Your VitaHome is now fully unlocked.");
        
        // 4. Tell AuthContext to re-fetch the /me route to update isPremium to true
        await refreshUser();
        
        // 5. Go back to where they came from
        router.back();
      }

    } catch (error) {
      console.error("Subscription flow error:", error);
      Alert.alert("Error", "Something went wrong processing your request.");
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn}>
          <Ionicons name="close" size={28} color={COLORS.text} />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* HERO SECTION */}
        <View style={styles.hero}>
          <View style={styles.iconCircle}>
            <Ionicons name="star" size={40} color="#FFD700" />
          </View>
          <Text style={styles.title}>VitalHome Pro</Text>
          <Text style={styles.subtitle}>Unlock the full potential of your smart home.</Text>
        </View>

        {/* FEATURES LIST */}
        <View style={styles.featuresContainer}>
          {features.map((feat, index) => (
            <View key={index} style={styles.featureRow}>
              <Ionicons name="checkmark-circle" size={20} color={COLORS.primary} />
              <Text style={styles.featureText}>{feat}</Text>
            </View>
          ))}
        </View>

        {/* PACKAGE SELECTION */}
        <View style={styles.plansContainer}>
          {/* MONTHLY CARD */}
          <TouchableOpacity 
            style={[styles.planCard, selectedPlan === 'monthly' && styles.planCardActive]}
            onPress={() => setSelectedPlan('monthly')}
            activeOpacity={0.8}
          >
            <View style={styles.planHeader}>
              <Text style={styles.planTitle}>Monthly</Text>
              {selectedPlan === 'monthly' && <Ionicons name="radio-button-on" size={20} color={COLORS.primary} />}
              {selectedPlan !== 'monthly' && <Ionicons name="radio-button-off" size={20} color={COLORS.textMuted} />}
            </View>
            <Text style={styles.planPrice}>199.99 TRY<Text style={styles.planPeriod}> / month</Text></Text>
          </TouchableOpacity>

          {/* YEARLY CARD */}
          <TouchableOpacity 
            style={[styles.planCard, selectedPlan === 'yearly' && styles.planCardActive]}
            onPress={() => setSelectedPlan('yearly')}
            activeOpacity={0.8}
          >
            <View style={styles.badge}>
              <Text style={styles.badgeText}>BEST VALUE</Text>
            </View>
            <View style={styles.planHeader}>
              <Text style={styles.planTitle}>Yearly</Text>
              {selectedPlan === 'yearly' && <Ionicons name="radio-button-on" size={20} color={COLORS.primary} />}
              {selectedPlan !== 'yearly' && <Ionicons name="radio-button-off" size={20} color={COLORS.textMuted} />}
            </View>
            <Text style={styles.planPrice}>1999.99 TRY<Text style={styles.planPeriod}> / year</Text></Text>
            <Text style={styles.savingsText}>Save ~400 TRY annually</Text>
          </TouchableOpacity>
        </View>

      </ScrollView>

      {/* BOTTOM ACTION */}
      <View style={styles.footer}>
        <Text style={styles.termsText}>
          Auto-renews until canceled. Cancel anytime in settings.
        </Text>
        <TouchableOpacity 
          style={[styles.subscribeBtn, isProcessing && styles.subscribeBtnDisabled]} 
          onPress={handleSubscribe}
          disabled={isProcessing}
        >
          {isProcessing ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.subscribeBtnText}>
              Subscribe {selectedPlan === 'yearly' ? 'Yearly' : 'Monthly'}
            </Text>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', justifyContent: 'flex-end', paddingHorizontal: 20, paddingTop: 10 },
  closeBtn: { padding: 5 },
  scrollContent: { padding: 20 },
  
  hero: { alignItems: 'center', marginBottom: 30 },
  iconCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255, 215, 0, 0.1)', justifyContent: 'center', alignItems: 'center', marginBottom: 15 },
  title: { fontSize: 28, fontWeight: 'bold', color: COLORS.text, marginBottom: 8 },
  subtitle: { fontSize: 15, color: COLORS.textMuted, textAlign: 'center' },
  
  featuresContainer: { backgroundColor: COLORS.card, borderRadius: SIZES.radiusMd, padding: 20, marginBottom: 30, borderWidth: 1, borderColor: COLORS.border },
  featureRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 15, gap: 10 },
  featureText: { color: COLORS.text, fontSize: 15 },
  
  plansContainer: { gap: 15 },
  planCard: { backgroundColor: COLORS.card, borderRadius: SIZES.radiusMd, padding: 20, borderWidth: 2, borderColor: COLORS.border, position: 'relative' },
  planCardActive: { borderColor: COLORS.primary, backgroundColor: 'rgba(77, 67, 229, 0.05)' },
  planHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  planTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  planPrice: { color: COLORS.text, fontSize: 24, fontWeight: 'bold' },
  planPeriod: { color: COLORS.textMuted, fontSize: 14, fontWeight: 'normal' },
  savingsText: { color: COLORS.success, fontSize: 12, marginTop: 8, fontWeight: '600' },
  badge: { position: 'absolute', top: -12, alignSelf: 'center', backgroundColor: COLORS.primary, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 },
  badgeText: { color: 'white', fontSize: 10, fontWeight: 'bold' },
  
  footer: { padding: 20, borderTopWidth: 1, borderTopColor: COLORS.card, backgroundColor: COLORS.background },
  termsText: { color: COLORS.textMuted, fontSize: 11, textAlign: 'center', marginBottom: 15 },
  subscribeBtn: { backgroundColor: COLORS.primary, paddingVertical: 18, borderRadius: 30, alignItems: 'center' },
  subscribeBtnDisabled: { opacity: 0.7 },
  subscribeBtnText: { color: 'white', fontSize: 16, fontWeight: 'bold' }
});