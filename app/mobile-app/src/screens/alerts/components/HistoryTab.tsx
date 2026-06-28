// src/screens/alerts/components/HistoryTab.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../../theme';

interface HistoryTabProps {
  historyData: any;
  onMarkAsRead: (id: number) => void;
  onClearAll: () => void; // <-- ADDED PROP
}

export default function HistoryTab({ historyData, onMarkAsRead, onClearAll }: HistoryTabProps) {
  const history = historyData?.data || [];

  if (history.length === 0) {
    return (
      <View style={styles.emptyState}>
        <MaterialCommunityIcons name="history" size={48} color={COLORS.textMuted} />
        <Text style={styles.emptyTitle}>No History</Text>
        <Text style={styles.emptyText}>You have no recent alerts or notifications.</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      
      {/* --- NEW HEADER ROW --- */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Recent Alerts</Text>
        <TouchableOpacity onPress={onClearAll} activeOpacity={0.6}>
          <Text style={styles.clearText}>Clear All</Text>
        </TouchableOpacity>
      </View>

      {/* --- HISTORY LIST --- */}
      {history.map((item: any) => {
        const isUnread = item.is_read === 0;

        return (
          <TouchableOpacity 
            key={item.id} 
            style={[styles.card, isUnread && styles.cardUnread]}
            activeOpacity={0.7}
            onPress={() => isUnread && onMarkAsRead(item.id)}
          >
            <View style={styles.iconContainer}>
              <MaterialCommunityIcons 
                name="bell-ring-outline" // We can make this dynamic later based on event type
                size={24} 
                color={isUnread ? COLORS.primary : COLORS.textMuted} 
              />
            </View>
            
            <View style={styles.textContainer}>
              <Text style={[styles.title, isUnread && styles.titleUnread]} numberOfLines={2}>
                {item.message || "Security Alert Detected"}
              </Text>
              <Text style={styles.timestamp}>
                {new Date(item.created_at).toLocaleString()}
              </Text>
            </View>

            {isUnread && <View style={styles.unreadDot} />}
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { paddingTop: 20 },
  
  // --- NEW STYLES FOR HEADER ---
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: 'bold',
  },
  clearText: {
    color: COLORS.danger, // Red text to signify deletion
    fontSize: 13,
    fontWeight: '600',
  },
  // -----------------------------

  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(26, 25, 45, 0.4)',
    borderRadius: SIZES.radiusMd,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.05)',
    marginBottom: 12,
  },
  cardUnread: {
    backgroundColor: 'rgba(26, 25, 45, 0.8)',
    borderColor: 'rgba(77, 67, 229, 0.3)', // Slight primary glow for unread
  },
  iconContainer: {
    width: 40, height: 40, borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.05)',
    justifyContent: 'center', alignItems: 'center',
    marginRight: 12,
  },
  textContainer: { flex: 1, marginRight: 10 },
  title: { color: COLORS.textMuted, fontSize: 14, lineHeight: 20, marginBottom: 4 },
  titleUnread: { color: COLORS.text, fontWeight: 'bold' },
  timestamp: { color: COLORS.textMuted, fontSize: 11 },
  unreadDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: COLORS.primary },
  
  emptyState: { alignItems: 'center', marginTop: 40, paddingHorizontal: 20 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', marginTop: 12, marginBottom: 8 },
  emptyText: { color: COLORS.textMuted, textAlign: 'center', fontSize: 14, lineHeight: 20 },
});