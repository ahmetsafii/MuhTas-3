import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { useAudioPlayer, useAudioPlayerStatus } from 'expo-audio'; // <-- NEW IMPORT
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { api } from '../../server/apiClient';
import { COLORS } from '../../theme';

interface AiEvent {
  id: number;
  sound_type: string;
  confidence_score: number; 
  audio_file_url: string | null; 
  created_at: string;
}

interface Props {
  events: AiEvent[];
  onFinished: () => void;
}

export default function AiFeedbackModal({ events, onFinished }: Props) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [loading, setLoading] = useState(false);
  
  const [showCorrectionInput, setShowCorrectionInput] = useState(false);
  const [customLabel, setCustomLabel] = useState('');

  const currentEvent = events[currentIndex];

  const API_BASE = 'https://ahmetsafi.com';   // matches nginx, HTTPS, no port

  const fullAudioUrl = currentEvent?.audio_file_url
    ? `${API_BASE}${currentEvent.audio_file_url}`
    : null;

  const player = useAudioPlayer(fullAudioUrl);
  const status = useAudioPlayerStatus(player);
  const isPlaying = status.playing;
  console.log('AUDIO URL ->', fullAudioUrl);
  // Reset states when moving to the next event
  useEffect(() => {
    setShowCorrectionInput(false);
    setCustomLabel('');
    if (fullAudioUrl) {
      player.replace(fullAudioUrl);   // was player.replace(currentEvent.audio_file_url)
    }
  }, [currentIndex]);

  const handlePlayAudio = () => {
    if (!currentEvent?.audio_file_url) return;
    
    // expo-audio doesn't auto-reset to the beginning when finished.
    // If they hit play again after it ends, rewind it to 0 seconds first!
    if (status.currentTime >= status.duration && status.duration > 0) {
      player.seekTo(0);
    }
    player.play();
  };

  const formatSoundType = (text: string) => {
    return text ? text.replace(/_/g, ' ').toUpperCase() : '';
  };

  const formatFriendlyDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const isToday = date.toDateString() === now.toDateString();
    
    const timeOptions: Intl.DateTimeFormatOptions = { hour: 'numeric', minute: '2-digit', hour12: true };
    const dateOptions: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric' };

    return isToday 
      ? `Today at ${date.toLocaleTimeString([], timeOptions)}`
      : `${date.toLocaleDateString([], dateOptions)} at ${date.toLocaleTimeString([], timeOptions)}`;
  };

  const handleFeedback = async (isCorrect: boolean, suggestedLabel: string | null = null) => {
    if (!isCorrect && !showCorrectionInput) {
      setShowCorrectionInput(true);
      return;
    }

    setLoading(true);
    try {
      await api.security.submitAiFeedback(currentEvent.id, isCorrect, suggestedLabel);
      
      if (currentIndex < events.length - 1) {
        setCurrentIndex(prev => prev + 1);
      } else {
        onFinished();
      }
    } catch (error) {
      console.error("Feedback error:", error);
    } finally {
      setLoading(false);
    }
  };

  if (!currentEvent) return null;

  return (
    <Modal transparent animationType="fade" visible={true}>
      <View style={styles.overlay}>
        <View style={styles.modalContainer}>
          
          <View style={styles.header}>
            <View style={styles.iconCircle}>
              <MaterialCommunityIcons name="brain" size={28} color={COLORS.primary} />
            </View>
            <Text style={styles.title}>AI Verification</Text>
            <Text style={styles.subtitle}>Help us improve our detection</Text>
          </View>

          <View style={styles.eventBox}>
            <Text style={styles.question}>Did you hear a:</Text>
            <Text style={styles.soundName}>{formatSoundType(currentEvent.sound_type)}</Text>
            
            <View style={styles.timeBadge}>
               <Ionicons name="time-outline" size={12} color={COLORS.textMuted} />
               <Text style={styles.timeText}>{formatFriendlyDate(currentEvent.created_at)}</Text>
            </View>

            {/* AUDIO PLAYER */}
            {currentEvent.audio_file_url && (
              <TouchableOpacity style={styles.audioBtn} onPress={handlePlayAudio} disabled={isPlaying}>
                <Ionicons name={isPlaying ? "volume-high" : "play-circle"} size={20} color={COLORS.primary} />
                <Text style={styles.audioBtnText}>{isPlaying ? "Playing..." : "Play Audio Clip"}</Text>
              </TouchableOpacity>
            )}
          </View>

          {/* DYNAMIC BOTTOM SECTION */}
          {showCorrectionInput ? (
            <View style={styles.correctionContainer}>
              <Text style={styles.correctionLabel}>What did you actually hear?</Text>
              <TextInput 
                style={styles.input}
                placeholder="e.g. Dog barking, Car horn..."
                placeholderTextColor={COLORS.textMuted}
                value={customLabel}
                onChangeText={setCustomLabel}
                autoFocus
              />
              <View style={styles.buttonRow}>
                <TouchableOpacity style={[styles.btn, styles.cancelBtn]} onPress={() => setShowCorrectionInput(false)}>
                  <Text style={styles.btnText}>Back</Text>
                </TouchableOpacity>
                <TouchableOpacity 
                  style={[styles.btn, styles.yesBtn]} 
                  onPress={() => handleFeedback(false, customLabel || 'other')}
                  disabled={loading}
                >
                  {loading ? <ActivityIndicator color="white" /> : <Text style={[styles.btnText, { color: 'white' }]}>Submit</Text>}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.buttonRow}>
              <TouchableOpacity 
                style={[styles.btn, styles.noBtn]} 
                onPress={() => handleFeedback(false)}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color={COLORS.danger} /> : (
                  <>
                    <Ionicons name="close-circle" size={20} color={COLORS.danger} />
                    <Text style={[styles.btnText, { color: COLORS.danger }]}>Incorrect</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity 
                style={[styles.btn, styles.yesBtn]} 
                onPress={() => handleFeedback(true)}
                disabled={loading}
              >
                {loading ? <ActivityIndicator color="white" /> : (
                  <>
                    <Ionicons name="checkmark-circle" size={20} color="white" />
                    <Text style={[styles.btnText, { color: 'white' }]}>Correct</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          )}
          
          {!showCorrectionInput && (
            <TouchableOpacity style={styles.skipLink} onPress={onFinished} disabled={loading}>
              <Text style={styles.skipText}>Verify later</Text>
            </TouchableOpacity>
          )}

        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.85)', justifyContent: 'center', alignItems: 'center', padding: 20 },
  modalContainer: { backgroundColor: COLORS.card, borderRadius: 24, padding: 25, width: '100%', maxWidth: 400, alignItems: 'center', borderWidth: 1, borderColor: COLORS.border },
  header: { alignItems: 'center', marginBottom: 15 },
  iconCircle: { width: 56, height: 56, borderRadius: 28, backgroundColor: `${COLORS.primary}15`, justifyContent: 'center', alignItems: 'center', marginBottom: 10 },
  title: { color: COLORS.text, fontSize: 20, fontWeight: 'bold' },
  subtitle: { color: COLORS.textMuted, fontSize: 13, marginTop: 2 },
  
  eventBox: { backgroundColor: COLORS.background, borderRadius: 16, padding: 18, width: '100%', alignItems: 'center', marginVertical: 15, borderWidth: 1, borderColor: COLORS.border },
  question: { color: COLORS.textMuted, fontSize: 13 },
  soundName: { color: COLORS.primary, fontSize: 22, fontWeight: '800', marginVertical: 8, letterSpacing: 0.5 },
  timeBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4, backgroundColor: `${COLORS.border}30`, paddingHorizontal: 8, paddingVertical: 3, borderRadius: 12 },
  timeText: { color: COLORS.textMuted, fontSize: 11, fontWeight: '500' },
  
  audioBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 15, backgroundColor: `${COLORS.primary}15`, paddingHorizontal: 15, paddingVertical: 8, borderRadius: 20 },
  audioBtnText: { color: COLORS.primary, fontWeight: '600', fontSize: 13 },

  correctionContainer: { width: '100%', alignItems: 'center' },
  correctionLabel: { color: COLORS.text, fontSize: 14, marginBottom: 10, fontWeight: '500' },
  input: { width: '100%', backgroundColor: COLORS.background, borderWidth: 1, borderColor: COLORS.border, borderRadius: 12, padding: 15, color: COLORS.text, marginBottom: 15 },
  
  buttonRow: { flexDirection: 'row', gap: 12, width: '100%' },
  btn: { flex: 1, height: 48, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  noBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.danger },
  cancelBtn: { backgroundColor: 'transparent', borderWidth: 1, borderColor: COLORS.textMuted },
  yesBtn: { backgroundColor: COLORS.primary },
  btnText: { fontWeight: '600', fontSize: 15, color: COLORS.textMuted },
  
  skipLink: { marginTop: 18 },
  skipText: { color: COLORS.textMuted, fontSize: 13, textDecorationLine: 'underline' }
});