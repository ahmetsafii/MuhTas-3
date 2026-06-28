// src/screens/devices/components/RoomFilter/index.tsx
import React from 'react';
import { ScrollView, TouchableOpacity, Text, StyleSheet, View } from 'react-native';
import { COLORS, SIZES } from '../../../../theme';

interface RoomFilterProps {
  rooms: any[];
  selectedRoomId: number | null;
  onSelectRoom: (roomId: number | null) => void;
  onAddRoom: () => void;                 // NEW: Function to open Add Room modal
  onDeleteRoom: (room: any) => void;     // NEW: Function to trigger delete alert
}

export default function RoomFilter({ rooms, selectedRoomId, onSelectRoom, onAddRoom, onDeleteRoom }: RoomFilterProps) {
  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* 'All Rooms' Default Pill */}
        <TouchableOpacity 
          style={[styles.pill, selectedRoomId === null && styles.pillActive]}
          onPress={() => onSelectRoom(null)}
          activeOpacity={0.7}
        >
          <Text style={[styles.pillText, selectedRoomId === null && styles.pillTextActive]}>
            All Rooms
          </Text>
        </TouchableOpacity>

        {/* Dynamic Room Pills (NO ICONS) */}
        {rooms.map((room) => {
          const isActive = selectedRoomId === room.id;
          return (
            <TouchableOpacity 
              key={room.id}
              style={[styles.pill, isActive && styles.pillActive]}
              onPress={() => onSelectRoom(room.id)}
              onLongPress={() => onDeleteRoom(room)} // NEW: Long press to delete!
              delayLongPress={500} // Half a second hold
              activeOpacity={0.7}
            >
              <Text style={[styles.pillText, isActive && styles.pillTextActive]}>
                {room.name}
              </Text>
            </TouchableOpacity>
          );
        })}

        {/* NEW: Add Room Pill */}
        <TouchableOpacity 
          style={styles.addPill}
          onPress={onAddRoom}
          activeOpacity={0.7}
        >
          <Text style={styles.addPillText}>+ Add</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginBottom: 20, marginTop: 10 },
  scrollContent: { paddingRight: SIZES.padding, gap: 10 },
  pill: {
    backgroundColor: COLORS.card,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  pillActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
  },
  pillText: {
    color: COLORS.textMuted,
    fontSize: 14,
    fontWeight: '600',
  },
  pillTextActive: { color: COLORS.text },
  // Style specifically for the Add button so it looks like an action
  addPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.2)',
    borderStyle: 'dashed',
    justifyContent: 'center',
  },
  addPillText: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: '600',
  }
});