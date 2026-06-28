// src/screens/add-device/simpleSetupStyles.ts
import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../../theme';

export const setupStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  scrollContent: { padding: SIZES.padding },
  title: { color: COLORS.text, fontSize: 24, fontWeight: 'bold', marginBottom: 8 },
  subtitle: { color: COLORS.textMuted, fontSize: 14, marginBottom: 30 },
  
  floatingFooter: { 
    position: 'absolute',
    left: SIZES.padding,
    right: SIZES.padding,
  },
  saveBtn: { 
    backgroundColor: COLORS.primary, 
    paddingVertical: 18, 
    borderRadius: 30,    
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8, 
  },
  saveBtnDisabled: { 
    opacity: 0.4,
    shadowOpacity: 0, 
    elevation: 0,
  },
  saveBtnText: { color: COLORS.text, fontSize: 16, fontWeight: 'bold' }
});