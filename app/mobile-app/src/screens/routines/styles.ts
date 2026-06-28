// src/screens/routines/styles.ts
import { StyleSheet } from 'react-native';
import { COLORS, SIZES } from '../../theme';

export const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COLORS.background },
  centerContainer: { flex: 1, backgroundColor: COLORS.background, justifyContent: 'center', alignItems: 'center' },
  headerContainer: { paddingHorizontal: SIZES.padding, paddingTop: 60, paddingBottom: 10, backgroundColor: COLORS.background, zIndex: 10 },
  headerTitle: { color: COLORS.text, fontSize: 28, fontWeight: 'bold', marginBottom: 20 },
  tabSwitcher: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.05)', borderRadius: SIZES.radiusMd, padding: 4 },
  tabButton: { flex: 1, paddingVertical: 10, alignItems: 'center', borderRadius: SIZES.radiusMd - 4 },
  tabButtonActive: { backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.border },
  tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '600' },
  tabTextActive: { color: COLORS.text, fontWeight: 'bold' },
  scrollContent: { paddingHorizontal: SIZES.padding, paddingBottom: 120, paddingTop: 20 },
});