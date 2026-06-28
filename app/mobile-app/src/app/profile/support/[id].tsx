// src/app/profile/support/[id].tsx
import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, FlatList, TextInput, 
  TouchableOpacity, KeyboardAvoidingView, Platform, ActivityIndicator 
} from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../../server/apiClient';
import { COLORS, SIZES } from '../../../theme';

export default function TicketDetailScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList>(null);

  const [ticket, setTicket] = useState<any>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    loadTicketDetails();
  }, [id]);

  const loadTicketDetails = async () => {
    try {
      const res = await api.support.getTicketDetails(id as string);
      if (res.success) {
        setTicket(res.data);
        setMessages(res.data.messages || []);
      }
    } catch (error) {
      console.error("Load ticket error:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendReply = async () => {
    if (!newMessage.trim() || isSending) return;

    setIsSending(true);
    try {
      const res = await api.support.replyToTicket(id as string, newMessage);
      if (res.success) {
        setNewMessage('');
        // Refresh messages
        loadTicketDetails();
      }
    } catch (error) {
      console.error("Reply error:", error);
    } finally {
      setIsSending(false);
    }
  };

  const renderMessage = ({ item }: any) => {
    const isUser = item.sender === 'user';
    return (
      <View style={[styles.messageWrapper, isUser ? styles.userWrapper : styles.devWrapper]}>
        <View style={[styles.messageBubble, isUser ? styles.userBubble : styles.devBubble]}>
          {!isUser && <Text style={styles.senderName}>Support Team</Text>}
          <Text style={[styles.messageText, isUser ? styles.userText : styles.devText]}>
            {item.message}
          </Text>
          <Text style={styles.timeText}>
            {new Date(item.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </Text>
        </View>
      </View>
    );
  };

  if (isLoading) {
    return (
      <View style={[styles.container, styles.center]}>
        <ActivityIndicator size="large" color={COLORS.primary} />
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* HEADER */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={COLORS.text} />
        </TouchableOpacity>
        <View style={styles.headerContent}>
          <Text style={styles.headerTitle} numberOfLines={1}>{ticket?.subject}</Text>
          <Text style={styles.headerStatus}>{ticket?.status?.toUpperCase()}</Text>
        </View>
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id.toString()}
        renderItem={renderMessage}
        contentContainerStyle={styles.listContent}
        onContentSizeChange={() => flatListRef.current?.scrollToEnd({ animated: true })}
      />

      {/* INPUT AREA */}
      <KeyboardAvoidingView 
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        keyboardVerticalOffset={Platform.OS === 'ios' ? 10 : 0}
      >
        <View style={[styles.inputContainer, { paddingBottom: insets.bottom + 10 }]}>
          <TextInput
            style={styles.input}
            placeholder="Type a message..."
            placeholderTextColor={COLORS.textMuted}
            value={newMessage}
            onChangeText={setNewMessage}
            multiline
          />
          <TouchableOpacity 
            style={[styles.sendBtn, !newMessage.trim() && styles.sendBtnDisabled]} 
            onPress={handleSendReply}
            disabled={!newMessage.trim() || isSending}
          >
            {isSending ? (
              <ActivityIndicator size="small" color="white" />
            ) : (
              <Ionicons name="send" size={20} color="white" />
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  center: { justifyContent: 'center', alignItems: 'center' },
  header: { 
    flexDirection: 'row', 
    alignItems: 'center', 
    padding: 15, 
    borderBottomWidth: 1, 
    borderBottomColor: COLORS.card 
  },
  backBtn: { marginRight: 15 },
  headerContent: { flex: 1 },
  headerTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' },
  headerStatus: { color: COLORS.success, fontSize: 11, fontWeight: 'bold', marginTop: 2 },
  listContent: { padding: 15, paddingBottom: 20 },
  
  // Message Styles
  messageWrapper: { marginBottom: 15, width: '100%' },
  userWrapper: { alignItems: 'flex-end' },
  devWrapper: { alignItems: 'flex-start' },
  messageBubble: { maxWidth: '80%', padding: 12, borderRadius: 15 },
  userBubble: { backgroundColor: COLORS.primary, borderBottomRightRadius: 2 },
  devBubble: { backgroundColor: COLORS.card, borderBottomLeftRadius: 2, borderWidth: 1, borderColor: COLORS.border },
  
  senderName: { color: COLORS.primary, fontSize: 11, fontWeight: 'bold', marginBottom: 4 },
  messageText: { fontSize: 15, lineHeight: 20 },
  userText: { color: 'white' },
  devText: { color: COLORS.text },
  timeText: { fontSize: 10, color: 'rgba(255,255,255,0.5)', marginTop: 4, alignSelf: 'flex-end' },

  // Input Styles
  inputContainer: { 
    flexDirection: 'row', 
    alignItems: 'flex-end', 
    padding: 10, 
    backgroundColor: COLORS.card,
    borderTopWidth: 1,
    borderTopColor: COLORS.border
  },
  input: { 
    flex: 1, 
    backgroundColor: COLORS.background, 
    borderRadius: 20, 
    paddingHorizontal: 15, 
    paddingTop: 10, 
    paddingBottom: 10, 
    color: COLORS.text,
    fontSize: 15,
    maxHeight: 100 
  },
  sendBtn: { 
    width: 44, 
    height: 44, 
    borderRadius: 22, 
    backgroundColor: COLORS.primary, 
    justifyContent: 'center', 
    alignItems: 'center', 
    marginLeft: 10 
  },
  sendBtnDisabled: { backgroundColor: COLORS.border }
});