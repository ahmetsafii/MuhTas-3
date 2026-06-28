// src/screens/home/components/AirQualityDashboard/HistoricalAirQuality.tsx
import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';
import { api } from '../../../../server/apiClient';
import { COLORS, SIZES } from '../../../../theme';

const SCREEN_WIDTH = Dimensions.get('window').width;
// Minimum width per data point — chart will scroll if data exceeds screen
const PX_PER_POINT = 48;
const CHART_HEIGHT = 220;
const CHART_PADDING_LEFT = 16;
const CHART_PADDING_RIGHT = 32;

interface HistoricalAirQualityProps {
  deviceId: number;
}

type Period = 'hourly' | 'daily';
type Metric = 'iaq' | 'co2' | 'voc' | 'temp' | 'hum';

const METRICS: Metric[] = ['iaq', 'co2', 'voc', 'temp', 'hum'];

const METRIC_LABELS: Record<Metric, string> = {
  iaq: 'IAQ',
  co2: 'CO₂',
  voc: 'VOC',
  temp: 'Temp',
  hum: 'Humid',
};

const METRIC_UNITS: Record<Metric, string> = {
  iaq: '',
  co2: 'ppm',
  voc: 'ppb',
  temp: '°C',
  hum: '%',
};

interface TooltipInfo {
  value: number;
  label: string;
  x: number;
  y: number;
}

export default function HistoricalAirQuality({ deviceId }: HistoricalAirQualityProps) {
  const [loading, setLoading] = useState(true);
  const [period, setPeriod] = useState<Period>('hourly');
  const [selectedMetric, setSelectedMetric] = useState<Metric>('iaq');
  const [telemetryData, setTelemetryData] = useState<any>({});
  const [tooltip, setTooltip] = useState<TooltipInfo | null>(null);
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (!deviceId) return;
    const fetchData = async () => {
      setLoading(true);
      setTooltip(null);
      try {
        const res = await api.telemetry.getHistory(deviceId, period, period === 'hourly' ? 1 : 30);
        setTelemetryData(res.data || {});
      } catch (error) {
        console.error('Failed to fetch telemetry history:', error);
      } finally {
        setLoading(false);
      }
    };
    fetchData();
  }, [deviceId, period]);

  // Reset tooltip when metric changes
  useEffect(() => {
    setTooltip(null);
  }, [selectedMetric]);

  const dataset: any[] = telemetryData[selectedMetric] || [];

  const getChartData = () => {
    if (dataset.length === 0) return null;

    const labels = dataset.map((d: any, index: number) => {
      const date = new Date(d.timestamp);
      if (period === 'hourly') {
        return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
      return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
    });

    const values = dataset.map((d: any) => parseFloat(d.value));

    return { labels, datasets: [{ data: values }] };
  };

  const chartData = getChartData();

  // Chart width: grow with data count, minimum fills screen
  const chartWidth = Math.max(
    SCREEN_WIDTH - SIZES.padding * 2,
    dataset.length * PX_PER_POINT + CHART_PADDING_LEFT + CHART_PADDING_RIGHT
  );

  const decimalPlaces =
    selectedMetric === 'iaq' || selectedMetric === 'co2' ? 0 : 1;

  return (
    <View style={styles.container}>
      {/* Metric Tabs */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.tabContainer}
        style={styles.tabScroll}
      >
        {METRICS.map((m) => (
          <TouchableOpacity
            key={m}
            style={[styles.tab, selectedMetric === m && styles.tabActive]}
            onPress={() => setSelectedMetric(m)}
          >
            <Text style={[styles.tabText, selectedMetric === m && styles.tabTextActive]}>
              {METRIC_LABELS[m]}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Period Toggle */}
      <View style={styles.periodToggle}>
        <TouchableOpacity
          style={[styles.periodBtn, period === 'hourly' && styles.periodBtnActive]}
          onPress={() => setPeriod('hourly')}
        >
          <Text style={[styles.periodText, period === 'hourly' && styles.periodTextActive]}>
            Last 24 Hours
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={[styles.periodBtn, period === 'daily' && styles.periodBtnActive]}
          onPress={() => setPeriod('daily')}
        >
          <Text style={[styles.periodText, period === 'daily' && styles.periodTextActive]}>
            Last 30 Days
          </Text>
        </TouchableOpacity>
      </View>

      {/* Chart Area */}
      <View style={styles.chartWrapper}>
        {loading ? (
          <ActivityIndicator size="large" color={COLORS.primary} />
        ) : chartData ? (
          <>
            {/* Tooltip */}
            {tooltip && (
              <View
                style={[
                  styles.tooltip,
                  {
                    // Keep tooltip within bounds
                    left: Math.min(
                      Math.max(tooltip.x - 48, 0),
                      SCREEN_WIDTH - SIZES.padding * 2 - 100
                    ),
                    top: Math.max(tooltip.y - 60, 0),
                  },
                ]}
                pointerEvents="none"
              >
                <Text style={styles.tooltipLabel}>{tooltip.label}</Text>
                <Text style={styles.tooltipValue}>
                  {tooltip.value.toFixed(decimalPlaces)}{' '}
                  <Text style={styles.tooltipUnit}>{METRIC_UNITS[selectedMetric]}</Text>
                </Text>
              </View>
            )}

            {/* Horizontally scrollable chart */}
            <ScrollView
              ref={scrollRef}
              horizontal
              showsHorizontalScrollIndicator={false}
              scrollEventThrottle={16}
              // Dismiss tooltip on scroll
              onScrollBeginDrag={() => setTooltip(null)}
              contentContainerStyle={{ paddingRight: 0 }}
            >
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
                  const label =
                    period === 'hourly'
                      ? date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
                      : date.toLocaleDateString([], {
                          weekday: 'short',
                          month: 'short',
                          day: 'numeric',
                        });
                  setTooltip({ value, label, x, y });
                }}
                chartConfig={{
                  backgroundColor: COLORS.card,
                  backgroundGradientFrom: COLORS.card,
                  backgroundGradientTo: COLORS.card,
                  decimalPlaces,
                  color: (opacity = 1) => `rgba(243, 156, 18, ${opacity})`,
                  labelColor: () => COLORS.textMuted,
                  propsForDots: {
                    r: dataset.length === 1 ? '5' : '3',
                    strokeWidth: '2',
                    stroke: COLORS.primary,
                    fill: COLORS.card,
                  },
                  propsForBackgroundLines: {
                    stroke: 'rgba(255,255,255,0.06)',
                    strokeDasharray: '4,4',
                  },
                }}
                style={styles.chart}
              />
            </ScrollView>
          </>
        ) : (
          <View style={styles.emptyState}>
            <Ionicons name="stats-chart-outline" size={48} color={COLORS.border} />
            <Text style={styles.emptyTitle}>No Data Yet</Text>
            <Text style={styles.emptySubtitle}>
              Not enough data has been collected for this timeframe.
            </Text>
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderRadius: SIZES.radiusMd,
    padding: 15,
    borderWidth: 1,
    borderColor: COLORS.border,
  },

  // Metric tabs
  tabScroll: {
    marginBottom: 14,
  },
  tabContainer: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 20,
    padding: 4,
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    marginRight: 4,
  },
  tabActive: {
    backgroundColor: COLORS.primary,
  },
  tabText: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFF',
  },

  // Period toggle
  periodToggle: {
    flexDirection: 'row',
    backgroundColor: COLORS.background,
    borderRadius: 12,
    padding: 3,
    marginBottom: 12,
  },
  periodBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 10,
  },
  periodBtnActive: {
    backgroundColor: COLORS.card,
    // subtle shadow to lift the active pill
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  periodText: {
    color: COLORS.textMuted,
    fontSize: 13,
    fontWeight: '600',
  },
  periodTextActive: {
    color: COLORS.primary,
    fontWeight: '700',
  },

  // Chart
  chartWrapper: {
    minHeight: CHART_HEIGHT,
    justifyContent: 'center',
    // clip so nothing bleeds outside the card
    overflow: 'hidden',
    borderRadius: 12,
  },
  chart: {
    borderRadius: 12,
    // No paddingRight hack needed — width is computed accurately
  },

  // Tooltip
  tooltip: {
    position: 'absolute',
    zIndex: 10,
    backgroundColor: COLORS.card,
    borderWidth: 1,
    borderColor: COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    alignItems: 'center',
    // subtle shadow
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 6,
  },
  tooltipLabel: {
    color: COLORS.textMuted,
    fontSize: 11,
    marginBottom: 2,
  },
  tooltipValue: {
    color: COLORS.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  tooltipUnit: {
    fontSize: 11,
    fontWeight: '400',
    color: COLORS.textMuted,
  },

  // Empty state
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderStyle: 'dashed',
    borderRadius: 10,
  },
  emptyTitle: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: 'bold',
    marginTop: 10,
  },
  emptySubtitle: {
    color: COLORS.textMuted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 5,
    paddingHorizontal: 20,
  },
});