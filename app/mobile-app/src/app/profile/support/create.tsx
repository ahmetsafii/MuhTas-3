// src/app/profile/support/create.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

const CATEGORIES = [
  { label: 'Mobile App', value: 'mobile_app' },
  { label: 'Hardware/Hub', value: 'embedded_hardware' },
  { label: 'Software Bug', value: 'software_bug' },
  { label: 'Other', value: 'other' }
];

export default function CreateTicketScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState('mobile_app');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!subject || !description) {
      Alert.alert("Missing Fields", "Please provide a subject and description.");
      return;
    }

    setIsSubmitting(true);
    try {
      await api.support.createTicket({
        subject,
        description,
        category,
        priority: 'medium'
      });
      Alert.alert("Success", "Your support ticket has been created.", [
        { text: "OK", onPress: () => router.back() }
      ]);
    } catch (error) {
      Alert.alert("Error", "Could not create ticket. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <View style={[styles.container, { paddingTop: insets.top, paddingBottom: insets.bottom }]}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.title}>New Support Ticket</Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.label}>Category</Text>
        <View style={styles.categoryContainer}>
          {CATEGORIES.map((cat) => (
            <TouchableOpacity 
              key={cat.value}
              style={[styles.catPill, category === cat.value && styles.catPillActive]}
              onPress={() => setCategory(cat.value)}
            >
              <Text style={[styles.catText, category === cat.value && styles.catTextActive]}>
                {cat.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text style={styles.label}>Subject</Text>
        <TextInput 
          style={styles.input}
          placeholder="What's the issue?"
          placeholderTextColor={COLORS.textMuted}
          value={subject}
          onChangeText={setSubject}
        />

        <Text style={styles.label}>Description</Text>
        <TextInput 
          style={[styles.input, styles.textArea]}
          placeholder="Please provide details..."
          placeholderTextColor={COLORS.textMuted}
          value={description}
          onChangeText={setDescription}
          multiline
          numberOfLines={6}
          textAlignVertical="top"
        />

        <TouchableOpacity 
          style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]} 
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? <ActivityIndicator color="white" /> : <Text style={styles.submitBtnText}>Submit Ticket</Text>}
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  header: { flexDirection: 'row', alignItems: 'center', padding: 20 },
  backBtn: { marginRight: 15 },
  title: { fontSize: 20, fontWeight: 'bold', color: COLORS.text },
  content: { padding: 20 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 10, marginTop: 15 },
  categoryContainer: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 10 },
  catPill: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20, borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.card },
  catPillActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catText: { color: COLORS.textMuted, fontSize: 13 },
  catTextActive: { color: 'white', fontWeight: 'bold' },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: SIZES.radiusMd, color: COLORS.text, padding: 15, fontSize: 16 },
  textArea: { height: 150, paddingTop: 15 },
  submitBtn: { backgroundColor: COLORS.primary, padding: 18, borderRadius: 30, alignItems: 'center', marginTop: 30 },
  submitBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});