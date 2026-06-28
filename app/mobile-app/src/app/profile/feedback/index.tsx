// src/app/profile/feedback/index.tsx
import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ScrollView, Alert, ActivityIndicator, KeyboardAvoidingView, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

const FEEDBACK_CATEGORIES = [
  { label: 'Mobile App', value: 'mobile_app', icon: 'phone-portrait-outline' }, 
  { label: 'Hardware', value: 'embedded_hardware', icon: 'hardware-chip-outline' },
  { label: 'Software/Firmware', value: 'embedded_software', icon: 'code-slash-outline' },
  { label: 'Other', value: 'general', icon: 'help-circle-outline' } 
];

export default function FeedbackScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [category, setCategory] = useState('mobile_app');
  const [rating, setRating] = useState(5);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!message) {
      Alert.alert("Required", "Please provide your feedback message.");
      return;
    }

    setIsSubmitting(true);
    try {
      await api.support.submitFeedback({
        category,
        rating,
        subject: subject || `${category} feedback`,
        message
      });
      
      Alert.alert("Thank You!", "Your feedback helps us improve.", [
        { text: "Done", onPress: () => router.back() }
      ]);
    } catch (error) {
      console.error(error);
      Alert.alert("Error", "Could not submit feedback. Try again later.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1, backgroundColor: COLORS.background }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* HEADER */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="close" size={28} color={COLORS.text} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Give Feedback</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={[styles.scrollContent, { paddingBottom: insets.bottom + 20 }]}>
        <Text style={styles.introText}>How are we doing? Your input goes directly to our development team.</Text>

        {/* STAR RATING */}
        <View style={styles.ratingSection}>
          <Text style={styles.label}>Rate your experience</Text>
          <View style={styles.starsRow}>
            {[1, 2, 3, 4, 5].map((star) => (
              <TouchableOpacity key={star} onPress={() => setRating(star)}>
                <Ionicons 
                  name={star <= rating ? "star" : "star-outline"} 
                  size={40} 
                  color={star <= rating ? "#FFD700" : COLORS.border} 
                  style={{ marginHorizontal: 5 }}
                />
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* CATEGORY SELECTOR */}
        <Text style={styles.label}>What is your feedback about?</Text>
        <View style={styles.categoryGrid}>
          {FEEDBACK_CATEGORIES.map((item) => (
            <TouchableOpacity 
              key={item.value}
              style={[styles.catBox, category === item.value && styles.catBoxActive]}
              onPress={() => setCategory(item.value)}
            >
              <Ionicons 
                name={item.icon as any} 
                size={24} 
                color={category === item.value ? 'white' : COLORS.textMuted} 
              />
              <Text style={[styles.catLabel, category === item.value && styles.catLabelActive]}>
                {item.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* INPUTS */}
        <Text style={styles.label}>Subject (Optional)</Text>
        <TextInput 
          style={styles.input}
          placeholder="Summary of your feedback"
          placeholderTextColor={COLORS.textMuted}
          value={subject}
          onChangeText={setSubject}
        />

        <Text style={styles.label}>Your Message</Text>
        <TextInput 
          style={[styles.input, styles.textArea]}
          placeholder="Tell us what you like or what we can fix..."
          placeholderTextColor={COLORS.textMuted}
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={5}
          textAlignVertical="top"
        />

        <TouchableOpacity 
          style={[styles.submitBtn, isSubmitting && { opacity: 0.7 }]} 
          onPress={handleSubmit}
          disabled={isSubmitting}
        >
          {isSubmitting ? (
            <ActivityIndicator color="white" />
          ) : (
            <Text style={styles.submitBtnText}>Submit Feedback</Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between', 
    paddingHorizontal: 16, 
    paddingBottom: 15,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.card
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  headerTitle: { fontSize: 18, fontWeight: 'bold', color: COLORS.text },
  scrollContent: { padding: 20 },
  introText: { color: COLORS.textMuted, fontSize: 15, marginBottom: 25, lineHeight: 22 },
  label: { color: COLORS.text, fontSize: 14, fontWeight: '600', marginBottom: 12, marginTop: 10 },
  ratingSection: { alignItems: 'center', marginBottom: 30 },
  starsRow: { flexDirection: 'row' },
  categoryGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 25 },
  catBox: { 
    width: '48%', 
    backgroundColor: COLORS.card, 
    padding: 15, 
    borderRadius: 12, 
    borderWidth: 1, 
    borderColor: COLORS.border,
    alignItems: 'center',
    gap: 8
  },
  catBoxActive: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  catLabel: { fontSize: 12, color: COLORS.textMuted, fontWeight: '600', textAlign: 'center' },
  catLabelActive: { color: 'white' },
  input: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border, borderRadius: SIZES.radiusMd, color: COLORS.text, padding: 15, fontSize: 16, marginBottom: 15 },
  textArea: { height: 120, paddingTop: 15 },
  submitBtn: { backgroundColor: COLORS.primary, padding: 18, borderRadius: 30, alignItems: 'center', marginTop: 20 },
  submitBtnText: { color: 'white', fontWeight: 'bold', fontSize: 16 }
});