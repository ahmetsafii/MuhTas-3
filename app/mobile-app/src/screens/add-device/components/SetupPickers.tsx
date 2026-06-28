// src/screens/add-device/components/SetupPickers.tsx
import React from 'react';
import { View, Text, ScrollView, TouchableOpacity, StyleSheet } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { COLORS } from '../../../theme';

// --- ICON PICKER ---
export function IconPicker({ options, selected, onSelect }: { options: string[], selected: string, onSelect: (val: string) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>Choose an Icon</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
        {options.map(iconName => (
          <TouchableOpacity 
            key={iconName} 
            style={[styles.iconPill, selected === iconName && styles.pillActive]}
            onPress={() => onSelect(iconName)} activeOpacity={0.7}
          >
            <MaterialCommunityIcons name={iconName as any} size={24} color={selected === iconName ? COLORS.text : COLORS.textMuted} />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
}

// --- ROOM PICKER ---
export function RoomPicker({ rooms, selected, onSelect }: { rooms: any[], selected: number | null, onSelect: (val: number) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>Assign to Room</Text>
      {rooms.length === 0 ? (
        <Text style={styles.errorText}>No rooms found. Please add a room first.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
          {rooms.map(room => (
            <TouchableOpacity 
              key={room.id} style={[styles.textPill, selected === room.id && styles.pillActive]}
              onPress={() => onSelect(room.id)} activeOpacity={0.7}
            >
              <Text style={[styles.pillText, selected === room.id && styles.pillTextActive]}>{room.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

// --- HUB PICKER ---
export function HubPicker({ hubs, selected, onSelect }: { hubs: any[], selected: number | null, onSelect: (val: number) => void }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label}>Parent Hub</Text>
      {hubs.length === 0 ? (
        <Text style={styles.errorText}>No hubs found. You must set up a Hub first.</Text>
      ) : (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.horizontalScroll}>
          {hubs.map(hub => (
            <TouchableOpacity 
              key={hub.id} style={[styles.textPill, selected === hub.id && styles.pillActive]}
              onPress={() => onSelect(hub.id)} activeOpacity={0.7}
            >
              <MaterialCommunityIcons name="router-wireless" size={16} color={selected === hub.id ? COLORS.text : COLORS.textMuted} style={{ marginRight: 6 }} />
              <Text style={[styles.pillText, selected === hub.id && styles.pillTextActive]}>{hub.name}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { marginBottom: 24 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 12, marginLeft: 4 },
  horizontalScroll: { gap: 10 },
  iconPill: { width: 50, height: 50, borderRadius: 25, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, justifyContent: 'center', alignItems: 'center' },
  textPill: { flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, paddingHorizontal: 16, paddingVertical: 12, borderRadius: 20 },
  pillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  pillText: { color: COLORS.textMuted, fontSize: 14, fontWeight: '600' },
  pillTextActive: { color: COLORS.text },
  errorText: { color: COLORS.danger, fontSize: 12, marginLeft: 4, fontStyle: 'italic' },
});