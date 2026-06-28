// src/screens/devices/styles.ts
import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../../theme';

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
    paddingHorizontal: SIZES.padding, 
    paddingBottom: 120 
  },
});