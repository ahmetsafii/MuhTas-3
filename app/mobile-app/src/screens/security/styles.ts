// src/screens/security/styles.ts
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
  header: {
    paddingHorizontal: SIZES.padding, 
    paddingTop: 60, 
    paddingBottom: 5,
    backgroundColor: COLORS.background, 
    zIndex: 10, 
    alignItems: 'center'
  },
  headerTitle: { 
    color: COLORS.text, 
    fontSize: 20, 
    fontWeight: 'bold' 
  },
  scrollContent: { 
    paddingHorizontal: SIZES.padding, 
    paddingBottom: 120, 
    alignItems: 'center' 
  },
});