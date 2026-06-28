// src/components/devices/DeviceSettings.tsx
import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../theme';

interface DeviceSettingsProps {
  isPrimary: boolean;
  onTogglePrimary: () => void;
  onDelete: () => void;
  onRename: () => void;
  onChangeRoom: () => void;
  onChangeSymbol: () => void;
  isPrimaryLoading?: boolean;
  isHub?: boolean;
}

export default function DeviceSettings(props: DeviceSettingsProps) {
  const { isPrimary, onTogglePrimary, onDelete, onRename, onChangeRoom, onChangeSymbol, isPrimaryLoading, isHub } = props;

  return (
    <View style={styles.container}>
      <Text style={styles.sectionLabel}>Configurations</Text>
      
      <View style={styles.card}>
        {isHub && (
          <>
            <TouchableOpacity style={styles.actionRow} onPress={onTogglePrimary} disabled={isPrimaryLoading}>
              <View style={[styles.iconBox, { backgroundColor: isPrimary ? `${COLORS.success}15` : `${COLORS.primary}15` }]}>
                <Ionicons name={isPrimary ? "home" : "home-outline"} size={20} color={isPrimary ? COLORS.success : COLORS.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.actionTitle}>{isPrimary ? "Unset Primary Hub" : "Set as Main Hub"}</Text>
                <Text style={styles.actionSub}>{isPrimary ? "Currently showing on Dashboard" : "Use for home dashboard sensors"}</Text>
              </View>
              {isPrimaryLoading ? <ActivityIndicator size="small" color={COLORS.primary} /> : <Ionicons name="chevron-forward" size={18} color={COLORS.border} />}
            </TouchableOpacity>
            <View style={styles.divider} />
          </>
        )}

        <TouchableOpacity style={styles.actionRow} onPress={onRename}>
          <View style={[styles.iconBox, { backgroundColor: `${COLORS.primary}10` }]}>
            <Ionicons name="pencil-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.actionTitle}>Rename Device</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity style={styles.actionRow} onPress={onChangeRoom}>
          <View style={[styles.iconBox, { backgroundColor: `${COLORS.primary}10` }]}>
            <Ionicons name="grid-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.actionTitle}>Move to Room</Text>
        </TouchableOpacity>

        <View style={styles.divider} />

        <TouchableOpacity style={styles.actionRow} onPress={onChangeSymbol}>
          <View style={[styles.iconBox, { backgroundColor: `${COLORS.primary}10` }]}>
            <Ionicons name="star-outline" size={20} color={COLORS.primary} />
          </View>
          <Text style={styles.actionTitle}>Change Device Symbol</Text>
        </TouchableOpacity>
      </View>

      <TouchableOpacity style={styles.deleteBtn} onPress={onDelete}>
        <Ionicons name="trash-outline" size={20} color={COLORS.danger} />
        <Text style={styles.deleteText}>Remove Device from System</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 10 },
  sectionLabel: { color: COLORS.textMuted, fontSize: 12, fontWeight: 'bold', marginBottom: 10, textTransform: 'uppercase' },
  card: { backgroundColor: COLORS.card, borderRadius: 12, padding: 15, marginBottom: 20, borderWidth: 1, borderColor: COLORS.border },
  actionRow: { flexDirection: 'row', alignItems: 'center', gap: 15, paddingVertical: 5 },
  iconBox: { width: 36, height: 36, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
  actionTitle: { color: COLORS.text, fontSize: 15, fontWeight: '600' },
  actionSub: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },
  divider: { height: 1, backgroundColor: COLORS.border, marginVertical: 12 },
  deleteBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 16, borderRadius: 12, borderWidth: 1, borderColor: `${COLORS.danger}30` },
  deleteText: { color: COLORS.danger, fontWeight: 'bold' }
});