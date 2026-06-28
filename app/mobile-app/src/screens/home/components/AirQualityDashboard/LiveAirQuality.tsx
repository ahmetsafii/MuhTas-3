// src/screens/home/components/AirQualityDashboard/LiveAirQuality.tsx
import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { COLORS, SIZES } from '../../../../theme';

interface LiveDataProps {
  data: any; 
}

export default function LiveAirQuality({ data }: LiveDataProps) {
  const temp = data?.temperature || '--';
  const humidity = data?.humidity || '--';
  const co2 = data?.co2 || '--';
  const voc = data?.voc || '--';
  const iaqValue = data?.iaq || 0;

  // Helper function to turn the IAQ number into text and colors
  const getIaqStatus = (value: number) => {
    if (value <= 50) return { text: 'Excellent', color: COLORS.success };
    if (value <= 100) return { text: 'Good', color: COLORS.success };
    if (value <= 150) return { text: 'Fair', color: COLORS.warning };
    if (value <= 200) return { text: 'Poor', color: COLORS.warning };
    return { text: 'Hazardous', color: COLORS.danger };
  };

  const iaqStatus = getIaqStatus(iaqValue);

  return (
    <View style={styles.container}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
        <Text style={{ color: COLORS.textMuted, fontSize: 12, fontWeight: '600' }}>
          {data?.isStale ? '⚠️ SENSOR OFFLINE' : '🟢 LIVE DATA'}
        </Text>
        <Text style={{ color: COLORS.textMuted, fontSize: 12 }}>
          Updated: {data?.lastUpdated || 'Waiting for data...'}
        </Text>
      </View>
      {/* Top Grid: 2x2 for Environment Metrics */}
      <View style={styles.grid}>
        {/* Temperature */}
        <View style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="thermometer-outline" size={18} color={COLORS.warning} />
            <Text style={styles.cardTitle}>Temp</Text>
          </View>
          <Text style={styles.valueText}>{temp}<Text style={styles.unitText}>°C</Text></Text>
        </View>

        {/* Humidity */}
        <View style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="water-outline" size={18} color="#3498DB" />
            <Text style={styles.cardTitle}>Humidity</Text>
          </View>
          <Text style={styles.valueText}>{humidity}<Text style={styles.unitText}>%</Text></Text>
        </View>

        {/* CO2 */}
        <View style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="cloud-outline" size={18} color={COLORS.text} />
            <Text style={styles.cardTitle}>CO2</Text>
          </View>
          <Text style={styles.valueText}>{co2} <Text style={styles.unitText}>ppm</Text></Text>
        </View>

        {/* VOC */}
        <View style={styles.glassCard}>
          <View style={styles.cardHeader}>
            <Ionicons name="flask-outline" size={18} color={COLORS.primary} />
            <Text style={styles.cardTitle}>VOC</Text>
          </View>
          <Text style={styles.valueText}>{voc} <Text style={styles.unitText}>ppm</Text></Text>
        </View>
      </View>

      {/* Bottom Full-Width IAQ Card */}
      <View style={[styles.glassCard, styles.iaqCard]}>
        <View style={styles.iaqLeft}>
          <Ionicons name="leaf" size={28} color={iaqStatus.color} />
          <View style={{ marginLeft: 12 }}>
            <Text style={styles.cardTitle}>Indoor Air Quality</Text>
            <Text style={[styles.iaqStatusText, { color: iaqStatus.color }]}>
              {iaqStatus.text}
            </Text>
          </View>
        </View>
        
        {/* The big number on the right */}
        <View style={styles.iaqRight}>
          <Text style={[styles.iaqValueText, { color: iaqStatus.color }]}>
            {iaqValue}
          </Text>
          <Text style={styles.iaqUnit}>AQI</Text>
        </View>
      </View>

    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 15, // Space between grid and the bottom IAQ card
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 15,
    justifyContent: 'space-between',
  },
  glassCard: {
    width: '47%', 
    backgroundColor: 'rgba(26, 25, 45, 0.6)', // Semi-transparent dark blue/purple
    borderRadius: SIZES.radiusMd,
    padding: 16,
    // The glassmorphism border trick
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)', 
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    color: COLORS.textMuted,
    marginLeft: 6,
    fontSize: 12,
    fontWeight: '600',
    textTransform: 'uppercase',
  },
  valueText: {
    color: COLORS.text,
    fontSize: 22,
    fontWeight: 'bold',
  },
  unitText: {
    fontSize: 12,
    color: COLORS.textMuted,
    fontWeight: 'normal',
  },
  // Full width IAQ Card Styles
  iaqCard: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 20,
    backgroundColor: 'rgba(26, 25, 45, 0.8)', // Slightly darker for emphasis
  },
  iaqLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  iaqStatusText: {
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 2,
  },
  iaqRight: {
    alignItems: 'flex-end',
  },
  iaqValueText: {
    fontSize: 32,
    fontWeight: '900',
    lineHeight: 34,
  },
  iaqUnit: {
    fontSize: 10,
    color: COLORS.textMuted,
    fontWeight: 'bold',
  }
});