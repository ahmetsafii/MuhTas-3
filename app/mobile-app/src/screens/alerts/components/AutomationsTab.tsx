// src/screens/alerts/components/AutomationsTab.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../theme';
import RuleCard from './RuleCard';

interface AutomationsTabProps {
  automationsData: any;
  onToggle: (id: number, isEnabled: boolean) => void;
  onDelete: (id: number) => void;
  onAddPress: () => void;
}

export default function AutomationsTab({ automationsData, onToggle, onDelete, onAddPress }: AutomationsTabProps) {
  const automations = automationsData?.data || [];

  const formatAutomationInfo = (auto: any) => {
    switch (auto.automation_type) {
      case 'auto_off_timer':
        return { subtitle: `Turns ${auto.action_state} after ${auto.trigger_value} mins`, icon: 'timer-sand' };
      case 'scheduled_action':
        return { subtitle: `Scheduled to turn ${auto.action_state} at ${auto.trigger_value}`, icon: 'clock-outline' };
      default:
        return { subtitle: `Triggers ${auto.action_state}`, icon: 'robot' };
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={onAddPress} activeOpacity={0.8}>
        <MaterialCommunityIcons name="plus" size={24} color={COLORS.text} />
        <Text style={styles.addBtnText}>Create Automation</Text>
      </TouchableOpacity>

      {automations.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="robot-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Automations</Text>
          <Text style={styles.emptyText}>Create an automation to schedule your devices or set auto-off timers.</Text>
        </View>
      ) : (
        automations.map((auto: any) => {
          const { subtitle, icon } = formatAutomationInfo(auto);
          return (
            <RuleCard 
              key={auto.id}
              title={auto.name} // Your DB has a 'name' field for automations
              subtitle={subtitle}
              icon={icon}
              isEnabled={auto.is_enabled === 1}
              onToggle={(val) => onToggle(auto.id, val)}
              onDelete={() => onDelete(auto.id)}
            />
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingTop: 20 },
  addBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: COLORS.primary, paddingVertical: 14, borderRadius: SIZES.radiusMd,
    marginBottom: 20,
  },
  addBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginLeft: 8 },
  emptyState: { alignItems: 'center', marginTop: 40, paddingHorizontal: 20 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', marginTop: 12, marginBottom: 8 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', fontSize: 14, lineHeight: 20 },
});