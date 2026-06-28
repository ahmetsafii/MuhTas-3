// src/screens/security/components/EventFeed.tsx
import { MaterialCommunityIcons } from '@expo/vector-icons';
import React, { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { COLORS, SIZES } from '../../../theme';

export type EventCategory = 'ALL' | 'MOTION' | 'SOUND';

interface EventFeedProps {
  events: any[] | null;
  onEventPress?: (event: any) => void;
  onClear?: (category: EventCategory) => void; 
}

const EVENT_META: Record<string, { icon: string; label: string }> = {
  MOTION:      { icon: 'run-fast',        label: 'Motion Detected' },
  SOUND_CRY:   { icon: 'baby-face-outline', label: 'Crying Detected' },
  SOUND_GLASS: { icon: 'glass-fragile',   label: 'Glass Break' },
  SOUND_ALARM: { icon: 'alarm-light',     label: 'Alarm Sound' },
  HUB_TAMPER:  { icon: 'shield-alert',    label: 'Hub Tampered' },
};

const formatTime = (ts: string) => { 
  const date = new Date(ts);
  const now = new Date();
  const isToday = date.toDateString() === now.toDateString();
  const yest = new Date(now); yest.setDate(now.getDate() - 1);
  const isYesterday = date.toDateString() === yest.toDateString();
  const time = date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (isToday) return `Today, ${time}`;
  if (isYesterday) return `Yesterday, ${time}`;
  return `${date.toLocaleDateString([], { month: 'short', day: 'numeric' })}, ${time}`;
};

const getEventMeta = (eventType: string) => {
  if (!eventType) return { icon: 'alert-circle', label: 'Security Event' };
  if (EVENT_META[eventType]) return EVENT_META[eventType];
  
  if (eventType.startsWith('SOUND_')) {
    const rawSound = eventType.replace('SOUND_', '').replace(/_/g, ' ');
    const formattedLabel = rawSound.replace(/\b\w/g, (char) => char.toUpperCase());
    return { icon: 'waveform', label: formattedLabel };
  }
  return { icon: 'alert-circle', label: 'Security Event' };
};

export default function EventFeed({ events, onEventPress, onClear }: EventFeedProps) {
  const [activeTab, setActiveTab] = useState<EventCategory>('ALL');
  const INITIAL_RENDER_COUNT = 5;
  const [visibleCount, setVisibleCount] = useState(INITIAL_RENDER_COUNT);

  // Filter the events based on the active tab
  const filteredEvents = (events || []).filter(event => {
    if (activeTab === 'ALL') return true;
    if (activeTab === 'MOTION') return event.event_type === 'MOTION';
    if (activeTab === 'SOUND') return event.event_type?.startsWith('SOUND_');
    return true;
  });

  const displayedEvents = filteredEvents.slice(0, visibleCount);
  const hasMore = filteredEvents.length > visibleCount;

  const handleTabChange = (tab: EventCategory) => {
    setActiveTab(tab);
    setVisibleCount(INITIAL_RENDER_COUNT); // Reset visible count when switching tabs
  };

  const getEmptyMessage = () => {
    if (activeTab === 'MOTION') return 'No motion detected recently.';
    if (activeTab === 'SOUND') return 'No sound events detected.';
    return 'No security breaches detected.';
  };

  return (
    <View style={styles.container}>
      {/* Header & Clear Button */}
      <View style={styles.headerRow}>
        <Text style={styles.sectionTitle}>Breach History</Text>
        {filteredEvents.length > 0 && (
          <TouchableOpacity onPress={() => onClear && onClear(activeTab)} activeOpacity={0.6}>
            <Text style={styles.clearText}>
              {activeTab === 'ALL' ? 'Clear All' : `Clear ${activeTab === 'MOTION' ? 'Motion' : 'Sounds'}`}
            </Text>
          </TouchableOpacity>
        )}
      </View>

      {/* Tabs Row */}
      <View style={styles.tabsContainer}>
        {(['ALL', 'MOTION', 'SOUND'] as EventCategory[]).map((tab) => (
          <TouchableOpacity
            key={tab}
            style={[styles.tabBtn, activeTab === tab && styles.tabBtnActive]}
            onPress={() => handleTabChange(tab)}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
              {tab === 'ALL' ? 'All' : tab === 'MOTION' ? 'Motion' : 'Sound'}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* Empty State */}
      {filteredEvents.length === 0 ? (
        <View style={styles.emptyContainer}>
          <MaterialCommunityIcons name="shield-check" size={40} color={COLORS.success} />
          <Text style={styles.emptyTitle}>All Clear</Text>
          <Text style={styles.emptySubtitle}>{getEmptyMessage()}</Text>
        </View>
      ) : (
        /* Render Limited List */
        <>
          {displayedEvents.map((event, index) => {
            const uniqueKey = event.id ? `${event.event_type}_${event.id}` : `event_${index}`;
            const meta = getEventMeta(event.event_type);
            
            return (
              <TouchableOpacity 
                key={uniqueKey} 
                style={styles.eventRow}
                onPress={() => onEventPress && onEventPress(event)}
                activeOpacity={0.7}
              >
                <View style={styles.iconBubble}>
                  <MaterialCommunityIcons name={meta.icon as any} size={20} color={COLORS.danger} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.eventTitle}>{meta.label}</Text>
                  <Text style={styles.eventDetail}>
                    {event.device_name || 'Unknown Device'}
                    {event.room_name ? ` · ${event.room_name}` : ''}
                    {event.event_detail ? ` · ${event.event_detail}` : ''}
                  </Text>
                </View>
                <Text style={styles.eventTime}>{formatTime(event.created_at)}</Text>
              </TouchableOpacity>
            );
          })}

          {/* Load More Button */}
          {hasMore && (
            <TouchableOpacity 
              style={styles.loadMoreBtn} 
              onPress={() => setVisibleCount(prev => prev + 5)}
              activeOpacity={0.7}
            >
              <Text style={styles.loadMoreText}>Show More</Text>
              <MaterialCommunityIcons name="chevron-down" size={16} color={COLORS.textMuted} />
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 8,
    width: '100%',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: { 
    color: COLORS.text, 
    fontSize: 16, 
    fontWeight: 'bold', 
  },
  clearText: {
    color: COLORS.danger,
    fontSize: 13,
    fontWeight: '600',
  },
  
  /* Tabs Styling */
  tabsContainer: {
    flexDirection: 'row',
    marginBottom: 12,
    gap: 8,
  },
  tabBtn: {
    paddingVertical: 6,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabBtnActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  tabText: {
    fontSize: 13,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  tabTextActive: {
    color: '#FFF',
  },

  emptyContainer: {
    width: '100%',
    paddingVertical: 40,
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusLg,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', marginTop: 10 },
  emptySubtitle: { color: COLORS.textMuted, fontSize: 14, marginTop: 5 },

  eventRow: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  iconBubble: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: 'rgba(231, 76, 60, 0.12)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 14,
  },
  eventTitle: { color: COLORS.text, fontSize: 14, fontWeight: '700', marginBottom: 2 },
  eventDetail: { color: COLORS.textMuted, fontSize: 12 },
  eventTime: { color: COLORS.textMuted, fontSize: 11, marginLeft: 8 },

  loadMoreBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    marginTop: 4,
    borderRadius: SIZES.radiusMd,
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  loadMoreText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
    marginRight: 4,
  },
});