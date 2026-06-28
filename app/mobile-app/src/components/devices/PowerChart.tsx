// src/screens/home/components/PowerDashboard/PowerGraph.tsx
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Dimensions, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { api } from '../../server/apiClient';
import { COLORS, SIZES } from '../../theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
const PX_PER_POINT = 48;
const CHART_HEIGHT = 220;

interface PowerGraphProps { deviceId: number; }
type Period = 'hourly' | 'daily';
type Metric = 'power' | 'voltage' | 'current';

const METRICS: Metric[] = ['power', 'voltage', 'current'];
const LABELS: Record<Metric, string> = { power: 'Power', voltage: 'Voltage', current: 'Current' };
const UNITS: Record<Metric, string> = { power: 'W', voltage: 'V', current: 'A' };

interface Tooltip { value: number; label: string; x: number; y: number; }

export default function PowerGraph({ deviceId }: PowerGraphProps) {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('hourly');
  const [metric, setMetric] = useState<Metric>('power');
  const [telemetry, setTelemetry] = useState<any>({});
  const [tooltip, setTooltip] = useState<Tooltip | null>(null);

  useEffect(() => {
    if (!deviceId) return;
    const fetchData = async () => {
      setLoading(true);
      setTooltip(null);
      try {
        const res = await api.telemetry.getHistory(deviceId, period, period === 'hourly' ? 1 : 30);
        setTelemetry(res.data || {});
      } catch (e) {
        console.error('Failed to fetch power history:', e);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [deviceId, period]);

  useEffect(() => { setTooltip(null); }, [metric]);

  const dataset: any[] = telemetry[metric] || [];

  const getChartData = () => {
    if (dataset.length === 0) return null;
    const labels = dataset.map((d: any) => {
      const date = new Date(d.timestamp);
      return period === 'hourly'
        ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    });
    const values = dataset.map((d: any) => parseFloat(d.value));
    return { labels, datasets: [{ data: values }] };
  };

  const chartData = getChartData();
  const chartWidth = Math.max(SCREEN_WIDTH - SIZES.padding * 2, dataset.length * PX_PER_POINT + 48);
  const decimals = metric === 'power' || metric === 'voltage' ? 0 : 2;

  return (
    <View style={styles.container}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContainer} style={styles.tabScroll}>
        {METRICS.map((m) => (
          <TouchableOpacity key={m} style={[styles.tab, metric === m && styles.tabActive]} onPress={() => setMetric(m)}>
            <Text style={[styles.tabText, metric === m && styles.tabTextActive]}>{LABELS[m]}</Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <View style={styles.periodToggle}>
        <TouchableOpacity style={[styles.periodBtn, period === 'hourly' && styles.periodBtnActive]} onPress={() => setPeriod('hourly')}>
          <Text style={[styles.periodText, period === 'hourly' && styles.periodTextActive]}>Last 24 Hours</Text>
        </TouchableOpacity>
        <TouchableOpacity style={[styles.periodBtn, period === 'daily' && styles.periodBtnActive]} onPress={() => setPeriod('daily')}>
          <Text style={[styles.periodText, period === 'daily' && styles.periodTextActive]}>Last 30 Days</Text>
        </TouchableOpacity>
      </View>

      <View style={styles.chartWrapper}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} />
        ) : chartData ? (
          <>
            {tooltip && (
              <View style={[styles.tooltip, { left: Math.min(Math.max(tooltip.x - 48, 0), SCREEN_WIDTH - SIZES.padding * 2 - 100), top: Math.max(tooltip.y - 60, 0) }]} pointerEvents="none">
                <Text style={styles.tooltipLabel}>{tooltip.label}</Text>
                <Text style={styles.tooltipValue}>{tooltip.value.toFixed(decimals)} <Text style={styles.tooltipUnit}>{UNITS[metric]}</Text></Text>
              </View>
            )}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} onScrollBeginDrag={() => setTooltip(null)}>
              <LineChart
                data={chartData}
                width={chartWidth}
                height={CHART_HEIGHT}
                withVerticalLines={false}
                withShadow={false}
                bezier
                fromZero={false}
                onDataPointClick={({ value, index, x, y }) => {
                  const item = dataset[index];
                  const date = new Date(item.timestamp);
                  const label = period === 'hourly'
                    ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                    : date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
                  setTooltip({ value, label, x, y });
                }}
                chartConfig={{
                  backgroundColor: COLORS.card,
                  backgroundGradientFrom: COLORS.card,
                  backgroundGradientTo: COLORS.card,
                  decimalPlaces: decimals,
                  color: (o = 1) => `rgba(243, 156, 18, ${o})`,
                  labelColor: () => COLORS.textMuted,
                  propsForDots: { r: dataset.length === 1 ? '5' : '3', strokeWidth: '2', stroke: COLORS.primary, fill: COLORS.card },
                  propsForBackgroundLines: { stroke: 'rgba(255,255,255,0.06)', strokeDasharray: '4,4' },
                }}
                style={styles.chart}
              />
            </ScrollView>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="flash-outline" size={48} color={COLORS.border} />
            <Text style={styles.emptyTitle}>No Data Yet</Text>
            <Text style={styles.emptySubtitle}>Energy data will appear once your relay starts reporting.</Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { backgroundColor: COLORS.card, borderRadius: SIZES.radiusMd, padding: 15, borderWidth: 1, borderColor: COLORS.border },
  tabScroll: { marginBottom: 14 },
  tabContainer: { flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 20, padding: 4 },
  tab: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 16, marginRight: 4 },
  tabActive: { backgroundColor: COLORS.primary },
  tabText: { color: COLORS.textMuted, fontSize: 12, fontWeight: '700' },
  tabTextActive: { color: '#FFF' },
  periodToggle: { flexDirection: 'row', backgroundColor: COLORS.background, borderRadius: 12, padding: 3, marginBottom: 12 },
  periodBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 10 },
  periodBtnActive: { backgroundColor: COLORS.card, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.25, shadowRadius: 3, elevation: 3 },
  periodText: { color: COLORS.textMuted, fontSize: 13, fontWeight: '600' },
  periodTextActive: { color: COLORS.primary, fontWeight: '700' },
  chartWrapper: { minHeight: CHART_HEIGHT, justifyContent: 'center', overflow: 'hidden', borderRadius: 12 },
  chart: { borderRadius: 12 },
  tooltip: { position: 'absolute', zIndex: 10, backgroundColor: COLORS.card, borderWidth: 1, borderColor: COLORS.primary, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 6, alignItems: 'center', shadowColor: COLORS.primary, shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.3, shadowRadius: 4, elevation: 6 },
  tooltipLabel: { color: COLORS.textMuted, fontSize: 11, marginBottom: 2 },
  tooltipValue: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  tooltipUnit: { fontSize: 11, fontWeight: '400', color: COLORS.textMuted },
  emptyState: { alignItems: 'center', justifyContent: 'center', paddingVertical: 40, borderWidth: 1, borderColor: COLORS.border, borderStyle: 'dashed', borderRadius: 10 },
  emptyTitle: { color: COLORS.text, fontSize: 16, fontWeight: 'bold', marginTop: 10 },
  emptySubtitle: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', marginTop: 5, paddingHorizontal: 20 },
});