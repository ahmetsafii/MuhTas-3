// src/app/profile/support/index.tsx
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, FlatList, TouchableOpacity, ActivityIndicator, RefreshControl } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

export default function SupportTicketsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [tickets, setTickets] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  useEffect(() => {
    loadTickets();
  }, []);

  const loadTickets = async () => {
    try {
      const res = await api.support.getTickets();
      setTickets(res.data || []);
    } catch (error) {
      console.error("Fetch tickets error:", error);
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  };

  const onRefresh = () => {
    setIsRefreshing(true);
    loadTickets();
  };

  const getStatusColor = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'open': return COLORS.success;
      case 'pending': return COLORS.warning;
      case 'closed': return COLORS.textMuted;
      default: return COLORS.primary;
    }
  };

  const renderTicket = ({ item }: any) => (
    <TouchableOpacity 
      style={styles.ticketCard} 
      onPress={() => router.push(`/profile/support/${item.id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.ticketHeader}>
        <Text style={styles.ticketSubject} numberOfLines={1}>{item.subject}</Text>
        <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(item.status)}20` }]}>
          <Text style={[styles.statusText, { color: getStatusColor(item.status) }]}>
            {item.status?.toUpperCase() || 'OPEN'}
          </Text>
        </View>
      </View>
      
      <View style={styles.ticketFooter}>
        <View style={styles.metaInfo}>
          <MaterialCommunityIcons name="tag-outline" size={14} color={COLORS.textMuted} />
          <Text style={styles.metaText}>{item.category?.replace('_', ' ')}</Text>
        </View>
        <Text style={styles.dateText}>
          {item.created_at ? new Date(item.created_at).toLocaleDateString() : ''}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <View style={[styles.container, { backgroundColor: COLORS.background }]}>
      {/* CUSTOM HEADER */}
      <View style={[styles.screenHeader, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Support Tickets</Text>
        <View style={{ width: 40 }} /> 
      </View>

      {isLoading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={COLORS.primary} />
        </View>
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(item) => item.id.toString()}
          renderItem={renderTicket}
          contentContainerStyle={[styles.listContent, { paddingBottom: insets.bottom + 100 }]}
          refreshControl={
            <RefreshControl refreshing={isRefreshing} onRefresh={onRefresh} tintColor={COLORS.primary} />
          }
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="chatbox-outline" size={80} color={COLORS.card} />
              <Text style={styles.emptyTitle}>No tickets found</Text>
              <Text style={styles.emptySub}>Need help? Create a new ticket below.</Text>
            </View>
          }
        />
      )}

      {/* FAB - FIXED POSITION WITH SAFE AREA */}
      <TouchableOpacity 
        style={[styles.fab, { bottom: insets.bottom + 20 }]}
        onPress={() => router.push('/profile/support/create')}
        activeOpacity={0.9}
      >
        <Ionicons name="add" size={28} color="white" />
        <Text style={styles.fabText}>New Ticket</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  screenHeader: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 16, 
    paddingBottom: 15,
    backgroundColor: COLORS.background,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.card
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  listContent: { padding: SIZES.padding },
  ticketCard: { 
    backgroundColor: COLORS.card, 
    borderRadius: SIZES.radiusMd, 
    padding: 18, 
    marginBottom: 15, 
    borderWidth: 1, 
    borderColor: COLORS.border,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2
  },
  ticketHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 15 },
  ticketSubject: { color: COLORS.text, fontSize: 17, fontWeight: '600', flex: 1, marginRight: 10 },
  statusBadge: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  statusText: { fontSize: 11, fontWeight: 'bold' },
  ticketFooter: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  metaInfo: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { color: COLORS.textMuted, fontSize: 13, textTransform: 'capitalize' },
  dateText: { color: COLORS.textMuted, fontSize: 13 },
  emptyState: { alignItems: 'center', marginTop: 100, paddingHorizontal: 40 },
  emptyTitle: { color: COLORS.text, fontSize: 18, fontWeight: 'bold', marginTop: 15 },
  emptySub: { color: COLORS.textMuted, textAlign: 'center', marginTop: 8, fontSize: 14 },
  fab: { 
    position: 'absolute', 
    right: 20, 
    backgroundColor: COLORS.primary, 
    flexDirection: 'row', 
    alignItems: 'center', 
    paddingHorizontal: 22, 
    paddingVertical: 14, 
    borderRadius: 35, 
    elevation: 8, 
    shadowColor: COLORS.primary, 
    shadowOffset: { width: 0, height: 4 }, 
    shadowOpacity: 0.4, 
    shadowRadius: 6 
  },
  fabText: { color: 'white', fontWeight: 'bold', fontSize: 16, marginLeft: 8 }
});