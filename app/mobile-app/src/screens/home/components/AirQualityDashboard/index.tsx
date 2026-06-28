// src/screens/home/components/AirQualityDashboard/index.tsx
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS } from '../../../../theme';
import SectionHeader from '../common/SectionHeader';
import HistoricalAirQuality from './HistoricalAirQuality';
import LiveAirQuality from './LiveAirQuality';
import NoAirModule from './NoAirModule';

interface AirQualityDashboardProps {
  hasModule: boolean;
  hubName?: string; 
  hubId?: number; // <-- 1. Add hubId to the interface
  data: any; 
}

export default function AirQualityDashboard({ hasModule, hubName, hubId, data }: AirQualityDashboardProps) {
  const [viewMode, setViewMode] = useState<'live' | 'history'>('live');

  const renderToggle = () => {
    if (!hasModule) return null; 
    
    return (
      <View style={styles.toggleContainer}>
        <TouchableOpacity 
          style={[styles.toggleBtn, viewMode === 'live' && styles.activeBtn]}
          onPress={() => setViewMode('live')}
        >
          <Text style={[styles.toggleText, viewMode === 'live' && styles.activeText]}>Live</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.toggleBtn, viewMode === 'history' && styles.activeBtn]}
          onPress={() => setViewMode('history')}
        >
          <Text style={[styles.toggleText, viewMode === 'history' && styles.activeText]}>History</Text>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View>
      <SectionHeader 
        title="Environment" 
        subtitle={hubName ? `Selected Hub: ${hubName}` : undefined} 
        rightComponent={renderToggle()} 
      />
      
      {!hasModule ? (
        <NoAirModule />
      ) : viewMode === 'live' ? (
        <LiveAirQuality data={data?.live} />
      ) : (
        // 2. Safely pass the hubId down to the historical component
        // We use a fallback of 0 just in case TypeScript complains, but hasModule protects this
        <HistoricalAirQuality deviceId={hubId || 0} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  toggleContainer: {
    flexDirection: 'row',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 20,
    padding: 4,
  },
  toggleBtn: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
  },
  activeBtn: {
    backgroundColor: COLORS.primary,
  },
  toggleText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '600',
  },
  activeText: {
    color: COLORS.text,
  },
  placeholderCard: {
    height: 150, 
    justifyContent: 'center', 
    alignItems: 'center', 
    backgroundColor: COLORS.card, 
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed'
  },
  placeholderText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '500'
  }
});