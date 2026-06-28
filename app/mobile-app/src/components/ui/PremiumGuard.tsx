import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { COLORS } from '../../theme';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

interface Props {
  children: React.ReactNode;
  featureName: string;
}

export default function PremiumGuard({ children, featureName }: Props) {
  const { isPremium } = useAuth();
  const router = useRouter();
  // If they are premium, render the actual chart/content normally!
  if (isPremium) {
    return <>{children}</>;
  }

  // If they are NOT premium, render this locked card instead
  return (
    <View style={styles.lockedCard}>
      <View style={styles.iconCircle}>
        <Ionicons name="lock-closed" size={24} color={COLORS.primary} />
      </View>
      <Text style={styles.title}>Premium Feature</Text>
      <Text style={styles.description}>
        Visualizing {featureName} requires a VitalHome Pro subscription.
      </Text>
      <TouchableOpacity 
        style={styles.btn}
        onPress={() => router.push('/premium')}
      >
        <Text style={styles.btnText}>Upgrade to Pro</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  lockedCard: { 
    padding: 24, 
    backgroundColor: COLORS.card, 
    borderRadius: 12, 
    alignItems: 'center', 
    borderStyle: 'dashed', 
    borderWidth: 1, 
    borderColor: COLORS.primary,
    marginTop: 10
  },
  iconCircle: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: `${COLORS.primary}20`,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12
  },
  title: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 6 },
  description: { color: COLORS.textMuted, fontSize: 13, textAlign: 'center', marginBottom: 20, lineHeight: 20 },
  btn: { backgroundColor: COLORS.primary, paddingHorizontal: 24, paddingVertical: 12, borderRadius: 25 },
  btnText: { color: 'white', fontWeight: 'bold', fontSize: 14 }
});