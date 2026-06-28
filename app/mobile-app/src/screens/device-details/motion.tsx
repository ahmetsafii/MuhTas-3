// src/screens/device-details/motion.tsx
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import DeviceHeader from '../../components/devices/DeviceHeader';
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

// Format a timestamp into a relative "x ago" / time string
const formatRelative = (ts: string | null) => {
  if (!ts) return 'No activity yet';
  const date = new Date(ts);
  const diffMs = Date.now() - date.getTime();
  const diffMin = Math.floor(diffMs / 60000);

  if (diffMin < 1) return 'Just now';
  if (diffMin < 60) return `${diffMin} min${diffMin > 1 ? 's' : ''} ago`;
  if (diffMin < 1440) return `Today at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
  return date.toLocaleDateString([], { month: 'short', day: 'numeric' }) +
    ` at ${date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
};

// Format a row in the timeline
const formatEventTime = (ts: string) => {
  const date = new Date(ts);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yesterday.toDateString();

  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Today at ${time}`;
  if (isYesterday) return `Yesterday at ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })} at ${time}`;
};

export default function MotionView({ device }: { device: any }) {
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [events, setEvents] = useState<any[]>([]);
  const [todayCount, setTodayCount] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const res = await api.security.getDeviceMotion(device.id);
        if (active) {
          setEvents(res.data?.events || []);
          setTodayCount(res.data?.todayCount || 0);
        }
      } catch (e) {
        console.error('Failed to fetch motion events:', e);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [device.id]);

  const lastMotion = events.length > 0 ? events[0].created_at : device.last_motion_at;

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>

      {/* --- HEADER MOVED INSIDE THE LIST --- */}
      <DeviceHeader
        device={device}
        onEdit={() => router.push(`/device-settings/${device.id}` as any)}
      />
      <FlatList
        data={events}
        keyExtractor={(item) => String(item.id)}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <>


            {/* HERO: Last Motion */}
            <View style={styles.heroCard}>
              <View style={styles.heroIcon}>
                <Ionicons name="walk" size={32} color={COLORS.primary} />
              </View>
              <Text style={styles.heroLabel}>LAST MOTION</Text>
              <Text style={styles.heroValue}>{formatRelative(lastMotion)}</Text>
            </View>

            {/* STAT TILE: Today's count */}
            <View style={styles.statsRow}>
              <View style={styles.statCard}>
                <View style={[styles.iconBubble, { backgroundColor: 'rgba(32, 138, 239, 0.15)' }]}>
                  <Ionicons name="pulse-outline" size={16} color={COLORS.primary} />
                </View>
                <Text style={styles.statValue}>{todayCount}</Text>
                <Text style={styles.statLabel}>Detections Today</Text>
              </View>

              <View style={styles.statCard}>
                <View style={[styles.iconBubble, { backgroundColor: 'rgba(46, 204, 113, 0.15)' }]}>
                  <Ionicons name="time-outline" size={16} color={COLORS.success} />
                </View>
                <Text style={styles.statValue}>{events.length}</Text>
                <Text style={styles.statLabel}>Recent Events</Text>
              </View>
            </View>

            <Text style={styles.sectionLabel}>Detection History</Text>
          </>
        }
        renderItem={({ item }) => (
          <View style={styles.historyItem}>
            <View style={styles.historyIcon}>
              <Ionicons name="walk-outline" size={18} color={COLORS.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.historyStatus}>Motion Detected</Text>
              <Text style={styles.historyTime}>{formatEventTime(item.created_at)}</Text>
            </View>
          </View>
        )}
        ListEmptyComponent={
          loading ? (
            <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 30 }} />
          ) : (
            <View style={styles.emptyState}>
              <Ionicons name="moon-outline" size={40} color={COLORS.border} />
              <Text style={styles.emptyTitle}>No motion yet</Text>
              <Text style={styles.emptySubtitle}>
                Detections from this sensor will appear here.
              </Text>
            </View>
          )
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: SIZES.padding, paddingBottom: 40 },

  // --- HERO ---
  heroCard: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 24,
    alignItems: 'center',
    marginBottom: 12,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  heroIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: 'rgba(32, 138, 239, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroLabel: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
    marginBottom: 4,
  },
  heroValue: { color: COLORS.text, fontSize: 22, fontWeight: '800' },

  // --- STAT TILES ---
  statsRow: { flexDirection: 'row', gap: 10, marginBottom: 24 },
  statCard: {
    flex: 1,
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBubble: {
    width: 30,
    height: 30,
    borderRadius: 9,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 10,
  },
  statValue: { color: COLORS.text, fontSize: 22, fontWeight: '800', marginBottom: 2 },
  statLabel: { color: COLORS.textMuted, fontSize: 11, fontWeight: '500' },

  // --- HISTORY ---
  sectionLabel: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginBottom: 8 },
  historyItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.05)',
  },
  historyIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(32, 138, 239, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  historyStatus: { color: COLORS.text, fontSize: 14, fontWeight: '600' },
  historyTime: { color: COLORS.textMuted, fontSize: 12, marginTop: 2 },

  // --- EMPTY ---
  emptyState: { alignItems: 'center', paddingVertical: 40 },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginTop: 12 },
  emptySubtitle: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', marginTop: 5, paddingHorizontal: 20 },
});