// src/screens/home/styles.ts
import { StyleSheet, Platform } from 'react-native';
import { COLORS } from '../../theme';

export const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: COLORS.background 
  },
  centerContainer: { 
    flex: 1, 
    backgroundColor: COLORS.background, 
    justifyContent: 'center', 
    alignItems: 'center' 
  },
  scrollContent: { 
    padding: 20, 
    paddingTop: 50, 
    paddingBottom: 100 
  },
  debugBox: { 
    backgroundColor: COLORS.card, 
    padding: 15, 
    borderRadius: 12, 
    marginTop: 40 
  },
  debugText: { 
    color: COLORS.success, 
    fontSize: 10, 
    fontFamily: Platform.OS === 'ios' ? 'Courier' : 'monospace' 
  }
});