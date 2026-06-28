// src/screens/alerts/components/NotificationRulesTab.tsx
import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS, SIZES } from '../../../theme';
import RuleCard from './RuleCard';

interface NotificationRulesTabProps {
  rulesData: any; // The raw { success: true, data: [...] } object
  onToggle: (id: number, isEnabled: boolean) => void;
  onDelete: (id: number) => void;
  onAddPress: () => void;
}

export default function NotificationRulesTab({ rulesData, onToggle, onDelete, onAddPress }: NotificationRulesTabProps) {
  const rules = rulesData?.data || [];

  const formatRuleInfo = (rule: any) => {
    switch (rule.rule_type) {
      case 'low_battery':
        return { title: 'Low Battery Warning', subtitle: `Alert when below ${rule.threshold_value}%`, icon: 'battery-alert' };
      case 'daily_energy_limit':
        return { title: 'Daily Energy Limit', subtitle: `Alert when above ${rule.threshold_value} kWh`, icon: 'lightning-bolt' };
      case 'left_on_warning':
        return { title: 'Left On Warning', subtitle: `Alert when on for ${rule.threshold_value} mins`, icon: 'timer-alert' };
      default:
        return { title: 'Custom Alert', subtitle: `Value: ${rule.threshold_value}`, icon: 'bell-alert' };
    }
  };

  return (
    <View style={styles.container}>
      <TouchableOpacity style={styles.addBtn} onPress={onAddPress} activeOpacity={0.8}>
        <MaterialCommunityIcons name="plus" size={24} color={COLORS.text} />
        <Text style={styles.addBtnText}>Create New Alert</Text>
      </TouchableOpacity>

      {rules.length === 0 ? (
        <View style={styles.emptyState}>
          <MaterialCommunityIcons name="bell-outline" size={48} color={COLORS.textMuted} />
          <Text style={styles.emptyTitle}>No Alert Rules</Text>
          <Text style={styles.emptyText}>Create a rule to get notified about battery levels or energy usage.</Text>
        </View>
      ) : (
        rules.map((rule: any) => {
          const { title, subtitle, icon } = formatRuleInfo(rule);
          return (
            <RuleCard 
              key={rule.id}
              title={title}
              subtitle={subtitle}
              icon={icon}
              isEnabled={rule.is_enabled === 1}
              onToggle={(val) => onToggle(rule.id, val)}
              onDelete={() => onDelete(rule.id)}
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