// src/screens/home/components/PowerDashboard/PowerStats.tsx
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, SIZES } from '../../../../theme';

interface PowerStatsProps {
  data: any;
}

// Clean number formatting: drops trailing decimals, adds thousands separators
const fmt = (val: any, decimals = 0) => {
  const n = parseFloat(val);
  if (isNaN(n)) return '0';
  return n.toLocaleString(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: decimals,
  });
};

export default function PowerStats({ data }: PowerStatsProps) {
  const totalPower = parseFloat(data?.totalPower ?? data?.power ?? 0);
  const thisMonth = data?.thisMonth ?? 0;
  const dailyAvg = data?.dailyAvg ?? 0;
  const noneActive = !(totalPower > 0);

  return (
    <View style={styles.container}>
      {/* HERO: Total Power Draw */}
      <View style={styles.heroCard}>
        <View style={styles.heroTitleRow}>
          <View style={[styles.iconBubble, { backgroundColor: 'rgba(243, 156, 18, 0.15)' }]}>
            <Ionicons name="flash" size={16} color={COLORS.warning} />
          </View>
          <Text style={styles.heroTitle}>Power Draw</Text>
        </View>

        {noneActive ? (
          <>
            <View style={styles.heroValueRow}>
              <Text style={styles.heroValue}>0</Text>
              <Text style={styles.heroUnit}>W</Text>
            </View>
            <Text style={styles.heroSubtitle}>No relays are currently active</Text>
          </>
        ) : (
          <>
            <View style={styles.heroValueRow}>
              <Text style={styles.heroValue}>{fmt(totalPower, 1)}</Text>
              <Text style={styles.heroUnit}>W</Text>
            </View>
            <Text style={styles.heroSubtitle}>Total across all your relays</Text>
          </>
        )}
      </View>

      {/* STAT TILES: Energy usage */}
      <View style={styles.grid}>
        <View style={styles.statCard}>
          <View style={[styles.iconBubble, { backgroundColor: 'rgba(32, 138, 239, 0.15)' }]}>
            <Ionicons name="calendar-outline" size={16} color={COLORS.primary} />
          </View>
          <Text style={styles.statValue}>
            {fmt(thisMonth, 1)}
            <Text style={styles.statUnit}> kWh</Text>
          </Text>
          <Text style={styles.statLabel}>This Month</Text>
        </View>

        <View style={styles.statCard}>
          <View style={[styles.iconBubble, { backgroundColor: 'rgba(46, 204, 113, 0.15)' }]}>
            <Ionicons name="trending-up-outline" size={16} color={COLORS.success} />
          </View>
          <Text style={styles.statValue}>
            {fmt(dailyAvg, 1)}
            <Text style={styles.statUnit}> kWh</Text>
          </Text>
          <Text style={styles.statLabel}>Daily Average</Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 12 },

  // --- HERO CARD ---
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroTitleRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  heroTitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  heroValueRow: { flexDirection: 'row', alignItems: 'baseline', marginBottom: 4 },
  heroValue: {
    color: COLORS.text,
    fontSize: 52,
    fontWeight: '900',
    letterSpacing: -1.5,
  },
  heroUnit: {
    color: COLORS.warning,
    fontSize: 22,
    fontWeight: '800',
    marginLeft: 6,
  },
  heroSubtitle: { color: COLORS.textMuted, fontSize: 13 },

  // --- STAT TILES ---
  grid: { flexDirection: 'row', gap: 12 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBubble: {
    width: 32,
    height: 32,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  statValue: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  statUnit: { fontSize: 12, color: COLORS.textMuted, fontWeight: '500' },
  statLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: '500' },
});