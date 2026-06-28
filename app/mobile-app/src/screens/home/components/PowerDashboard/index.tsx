import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import PremiumGuard from '../../../../components/ui/PremiumGuard';
import { useAuth } from '../../../../context/AuthContext';
import { COLORS } from '../../../../theme';
import SectionHeader from '../common/SectionHeader';
import NoPowerModule from './NoPowerModule';
import PowerStats from './PowerStats';

interface PowerDashboardProps {
  hasModule: boolean;
  data: any; // { totalPower, reportingRelays, thisMonth, dailyAvg }
}

export default function PowerDashboard({ hasModule, data }: PowerDashboardProps) {
  const { isPremium, showPower, togglePowerVisibility } = useAuth();

  if (!isPremium && !showPower) return null;

  const renderRightHeader = () => {
    if (!isPremium) {
      return (
        <TouchableOpacity style={styles.hideBtn} onPress={() => togglePowerVisibility(false)}>
          <Ionicons name="eye-off-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.hideText}>Hide</Text>
        </TouchableOpacity>
      );
    }
    return null;
  };

  return (
    <View style={styles.container}>
      <SectionHeader title="Power Usage" rightComponent={renderRightHeader()} />
      {!hasModule ? (
        <NoPowerModule />
      ) : (
        <PremiumGuard featureName="Energy Analytics">
          <PowerStats data={data} />
        </PremiumGuard>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 25 },
  hideBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 4, paddingHorizontal: 8, backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: 12 },
  hideText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
});