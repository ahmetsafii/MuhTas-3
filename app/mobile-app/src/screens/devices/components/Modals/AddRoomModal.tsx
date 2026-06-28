// src/screens/devices/components/Modals/AddRoomModal.tsx
import React, { useState } from 'react';
import { 
  Modal, 
  View, 
  Text, 
  TextInput, 
  TouchableOpacity, 
  StyleSheet, 
  KeyboardAvoidingView, 
  Platform,
  ActivityIndicator
} from 'react-native';
import { COLORS, SIZES } from '../../../../theme'; // Adjust path if needed

interface AddRoomModalProps {
  visible: boolean;
  onClose: () => void;
  onAdd: (roomName: string) => Promise<void>;
}

export default function AddRoomModal({ visible, onClose, onAdd }: AddRoomModalProps) {
  const [roomName, setRoomName] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSave = async () => {
    if (!roomName.trim()) return; // Prevent empty saves
    
    setIsSubmitting(true);
    try {
      await onAdd(roomName.trim());
      setRoomName(''); // Clear the input on success
      onClose();       // Close the modal
    } catch (error) {
      console.error("Failed to save room", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancel = () => {
    setRoomName('');
    onClose();
  };

  return (
    <Modal
      visible={visible}
      transparent={true}
      animationType="fade"
      onRequestClose={handleCancel}
    >
      <KeyboardAvoidingView 
        style={styles.overlay} 
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <View style={styles.modalCard}>
          <Text style={styles.title}>Add New Room</Text>
          <Text style={styles.subtitle}>Create a new space to organize your devices.</Text>

          <TextInput
            style={styles.input}
            placeholder="e.g. Living Room, Garage..."
            placeholderTextColor={COLORS.textMuted}
            value={roomName}
            onChangeText={setRoomName}
            autoFocus={true}
            maxLength={30}
          />

          <View style={styles.buttonRow}>
            <TouchableOpacity 
              style={[styles.button, styles.cancelBtn]} 
              onPress={handleCancel}
              disabled={isSubmitting}
            >
              <Text style={styles.cancelBtnText}>Cancel</Text>
            </TouchableOpacity>

            <TouchableOpacity 
              style={[styles.button, styles.saveBtn, !roomName.trim() && styles.saveBtnDisabled]} 
              onPress={handleSave}
              disabled={!roomName.trim() || isSubmitting}
            >
              {isSubmitting ? (
                <ActivityIndicator color={COLORS.text} size="small" />
              ) : (
                <Text style={styles.saveBtnText}>Save Room</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)', // Dark semi-transparent background
    justifyContent: 'center',
    alignItems: 'center',
    padding: SIZES.padding,
  },
  modalCard: {
    width: '100%',
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusLg,
    padding: 24,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  title: {
    color: COLORS.text,
    fontSize: 20,
    fontWeight: 'bold',
    marginBottom: 8,
  },
  subtitle: {
    color: COLORS.textMuted,
    fontSize: 14,
    marginBottom: 20,
  },
  input: {
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: SIZES.radiusMd,
    color: COLORS.text,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 16,
    marginBottom: 24,
  },
  buttonRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  button: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: SIZES.radiusMd,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtn: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelBtnText: {
    color: COLORS.textMuted,
    fontWeight: 'bold',
    fontSize: 16,
  },
  saveBtn: {
    backgroundColor: COLORS.primary,
  },
  saveBtnDisabled: {
    opacity: 0.5,
  },
  saveBtnText: {
    color: COLORS.text,
    fontWeight: 'bold',
    fontSize: 16,
  }
});