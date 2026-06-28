import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, ScrollView, ActivityIndicator, Alert, Modal } from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

import { api } from '../../server/apiClient';
import { useAuth } from '../../context/AuthContext';
import { COLORS, SIZES } from '../../theme';

export default function ManagePremiumScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isPremium, refreshUser } = useAuth();

  const [isLoading, setIsLoading] = useState(true);
  const [isProcessing, setIsProcessing] = useState(false);
  const [subData, setSubData] = useState<any>(null);
  
  // 👇 State to control our custom cancel modal
  const [isCancelModalVisible, setIsCancelModalVisible] = useState(false);

  useFocusEffect(
    useCallback(() => {
      fetchSubDetails();
    }, [])
  );

  const fetchSubDetails = async () => {
    setIsLoading(true);
    try {
      const res = await api.payments.getSubscriptionStatus();
      if (res.success) {
        setSubData(res);
      }
    } catch (error) {
      console.error("Failed to fetch sub details:", error);
      Alert.alert("Error", "Could not load subscription details.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleUpdatePlan = async (newPlan: 'monthly' | 'yearly') => {
    Alert.alert("Confirm Switch", `Are you sure you want to switch to the ${newPlan} plan?`, [
      { text: "Cancel", style: "cancel" },
      { 
        text: "Confirm", 
        onPress: async () => {
          setIsProcessing(true);
          try {
            const res = await api.payments.updateSubscription(newPlan);
            if (res.success) {
              Alert.alert("Success", res.message);
              await fetchSubDetails(); 
            }
          } catch (error) {
            Alert.alert("Error", "Could not update subscription.");
          } finally {
            setIsProcessing(false);
          }
        }
      }
    ]);
  };

  // 👇 Our new function that actually calls the API based on their modal choice
  const processCancellation = async (cancelType: 'immediate' | 'period_end') => {
    setIsCancelModalVisible(false); // Hide the modal
    setIsProcessing(true);
    try {
      const res = await api.payments.cancelSubscription(cancelType);
      if (res.success) {
        Alert.alert("Subscription Canceled", res.message);
        await fetchSubDetails(); 
        await refreshUser(); // Refresh user context in case they canceled immediately and lost Pro status
      }
    } catch (error) {
      console.error("Cancel Error:", error);
      Alert.alert("Error", "Could not cancel subscription.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (isLoading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  if (!isPremium || subData?.plan === 'free') {
    return (
      <View style={[styles.container, { paddingTop: insets.top }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.freeContainer}>
          <Ionicons name="lock-closed" size={48} color={COLORS.primary} style={{ marginBottom: 20 }} />
          <Text style={styles.title}>You are not Premium</Text>
          <Text style={styles.subtitle}>Upgrade to Muhtas Pro to unlock advanced home automation and analytics.</Text>
          <TouchableOpacity 
            style={styles.primaryBtn}
            onPress={() => router.replace('/premium')}
          >
            <Text style={styles.primaryBtnText}>Upgrade to Pro</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const isYearly = subData?.plan === 'yearly';
  const endDate = new Date(subData?.currentPeriodEnd).toLocaleDateString();

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Manage Plan</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        
        <View style={styles.card}>
          <Text style={styles.cardLabel}>Current Plan</Text>
          <View style={styles.planRow}>
            <Text style={styles.planName}>Muhtas Pro ({isYearly ? 'Yearly' : 'Monthly'})</Text>
            <View style={styles.statusBadge}>
              <Text style={styles.statusText}>Active</Text>
            </View>
          </View>
          
          <Text style={styles.dateText}>
            {subData?.cancelAtPeriodEnd 
              ? `Cancels automatically on ${endDate}` 
              : `Renews automatically on ${endDate}`
            }
          </Text>

          {subData?.cancelAtPeriodEnd && (
            <View style={styles.warningBox}>
              <Ionicons name="warning" size={16} color={COLORS.danger} />
              <Text style={styles.warningText}>Your subscription is set to cancel. You will lose Pro access after {endDate}.</Text>
            </View>
          )}
        </View>

        {!subData?.cancelAtPeriodEnd && (
          <View style={styles.actionsContainer}>
            <Text style={styles.sectionTitle}>Change Billing Cycle</Text>
            
            {isYearly ? (
              <TouchableOpacity 
                style={styles.switchBtn} 
                onPress={() => handleUpdatePlan('monthly')}
                disabled={isProcessing}
              >
                <Text style={styles.switchBtnText}>Switch to Monthly (199.99 TRY / mo)</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity 
                style={[styles.switchBtn, { borderColor: COLORS.primary }]} 
                onPress={() => handleUpdatePlan('yearly')}
                disabled={isProcessing}
              >
                <Text style={[styles.switchBtnText, { color: COLORS.primary }]}>Switch to Yearly (Save ~400 TRY)</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {!subData?.cancelAtPeriodEnd && (
          <View style={styles.dangerZone}>
            <TouchableOpacity 
              style={styles.cancelBtn} 
              onPress={() => setIsCancelModalVisible(true)} // Open modal instead of Alert
              disabled={isProcessing}
            >
              <Text style={styles.cancelBtnText}>Cancel Subscription</Text>
            </TouchableOpacity>
          </View>
        )}

      </ScrollView>

      {/* 👇 CUSTOM CANCEL MODAL 👇 */}
      <Modal
        visible={isCancelModalVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setIsCancelModalVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <Ionicons name="warning-outline" size={40} color={COLORS.danger} style={{ marginBottom: 15 }} />
            <Text style={styles.modalTitle}>Cancel Subscription</Text>
            <Text style={styles.modalText}>How would you like to cancel your Muhtas Pro plan?</Text>

            <TouchableOpacity 
              style={styles.modalOptionBtn}
              onPress={() => processCancellation('period_end')}
            >
              <Text style={styles.modalOptionTitle}>Cancel at End of Billing Cycle</Text>
              <Text style={styles.modalOptionDesc}>Keep Pro features until {endDate}. You will not be billed again.</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.modalOptionBtn, { borderColor: 'rgba(255, 69, 58, 0.3)', backgroundColor: 'rgba(255, 69, 58, 0.05)' }]}
              onPress={() => processCancellation('immediate')}
            >
              <Text style={[styles.modalOptionTitle, { color: COLORS.danger }]}>Cancel Immediately</Text>
              <Text style={styles.modalOptionDesc}>Lose Pro features right now. (Applicable refunds will be processed by Stripe).</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={styles.modalCloseBtn}
              onPress={() => setIsCancelModalVisible(false)}
            >
              <Text style={styles.modalCloseText}>Nevermind, Keep Pro</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {isProcessing && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.overlayText}>Processing...</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 15, paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: COLORS.card },
  backBtn: { padding: 5 },
  headerTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  scrollContent: { padding: 20 },
  
  freeContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 30 },
  title: { color: COLORS.text, fontSize: 22, fontWeight: 'bold', marginBottom: 10 },
  subtitle: { color: COLORS.textMuted, fontSize: 15, textAlign: 'center', marginBottom: 30 },
  primaryBtn: { backgroundColor: COLORS.primary, paddingHorizontal: 30, paddingVertical: 15, borderRadius: 25 },
  primaryBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 },

  card: { backgroundColor: COLORS.card, borderRadius: SIZES.radiusMd, padding: 20, borderWidth: 1, borderColor: COLORS.border, marginBottom: 30 },
  cardLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: 'bold', textTransform: 'uppercase', marginBottom: 10 },
  planRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 },
  planName: { color: COLORS.text, fontSize: 18, fontWeight: 'bold' },
  statusBadge: { backgroundColor: 'rgba(77, 67, 229, 0.15)', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10 },
  statusText: { color: COLORS.primary, fontSize: 12, fontWeight: 'bold' },
  dateText: { color: COLORS.textMuted, fontSize: 14, marginTop: 10 },
  
  warningBox: { flexDirection: 'row', backgroundColor: 'rgba(255, 69, 58, 0.1)', padding: 12, borderRadius: 8, marginTop: 15, alignItems: 'center', gap: 10 },
  warningText: { color: COLORS.danger, fontSize: 12, flex: 1 },

  actionsContainer: { marginBottom: 30 },
  sectionTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 15 },
  switchBtn: { borderWidth: 1, borderColor: COLORS.border, padding: 18, borderRadius: SIZES.radiusMd, alignItems: 'center', backgroundColor: COLORS.card },
  switchBtnText: { color: COLORS.text, fontWeight: '600' },

  dangerZone: { marginTop: 20, paddingTop: 20, borderTopWidth: 1, borderTopColor: COLORS.card },
  cancelBtn: { padding: 18, borderRadius: SIZES.radiusMd, alignItems: 'center', borderWidth: 1, borderColor: 'rgba(255, 69, 58, 0.3)' },
  cancelBtnText: { color: COLORS.danger, fontWeight: 'bold' },

  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.7)', justifyContent: 'center', alignItems: 'center', zIndex: 999 },
  overlayText: { color: 'white', marginTop: 10, fontWeight: 'bold' },

  // Modal Styles
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContent: { width: '100%', backgroundColor: COLORS.card, borderRadius: SIZES.radiusLg, padding: 25, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  modalTitle: { color: COLORS.text, fontSize: 20, fontWeight: 'bold', marginBottom: 10 },
  modalText: { color: COLORS.textMuted, fontSize: 14, textAlign: 'center', marginBottom: 25 },
  modalOptionBtn: { width: '100%', borderWidth: 1, borderColor: COLORS.border, padding: 15, borderRadius: SIZES.radiusMd, marginBottom: 15, backgroundColor: COLORS.background },
  modalOptionTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 5 },
  modalOptionDesc: { color: COLORS.textMuted, fontSize: 12 },
  modalCloseBtn: { marginTop: 10, padding: 10 },
  modalCloseText: { color: COLORS.textMuted, fontWeight: 'bold', fontSize: 15 }
});