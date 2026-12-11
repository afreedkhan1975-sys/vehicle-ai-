import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, StatusBar, TouchableOpacity, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { LineChart, BarChart } from 'react-native-chart-kit';
import GlassCard from '../components/GlassCard';
import CircularProgress from '../components/CircularProgress';
import HealthBar from '../components/HealthBar';
import { useCockpitLayout } from '../components/CockpitShell';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSafeTop } from '../utils/layout';

const baseDarkChartConfig = {
  backgroundColor: '#0D1526',
  backgroundGradientFrom: '#0D1526',
  backgroundGradientTo: '#0D1526',
  backgroundGradientFromOpacity: 1,
  backgroundGradientToOpacity: 1,
  color: (opacity = 1) => `rgba(56, 189, 248, ${opacity})`,
  labelColor: () => '#94A3B8',
  strokeWidth: 2.5,
  barPercentage: 0.55,
  propsForBackgroundLines: {
    stroke: 'rgba(148, 163, 184, 0.12)',
  },
  propsForDots: { r: '4', strokeWidth: '2', stroke: '#38BDF8' },
};

const chartConfigIndigo = {
  ...baseDarkChartConfig,
  color: (opacity = 1) => `rgba(129, 140, 248, ${opacity})`,
  fillShadowGradient: '#818CF8',
  fillShadowGradientFrom: '#818CF8',
  fillShadowGradientTo: '#4F46E5',
  fillShadowGradientFromOpacity: 0.9,
  fillShadowGradientToOpacity: 0.35,
  propsForDots: { r: '4', strokeWidth: '2', stroke: '#818CF8' },
};

export default function AnalyticsScreen() {
  const { user } = useAuth();
  const safeTop = useSafeTop(8);
  const { width, isWide, containerMaxWidth } = useCockpitLayout();
  const [activeTab, setActiveTab] = useState('week');
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [vData, tData] = await Promise.all([
            apiService.getVehicles(),
            apiService.getTrips(),
          ]);
          if (active) {
            setVehicles(vData || []);
            setTrips(tData || []);
          }
        } catch (err) {
          console.error('Analytics load error:', err);
        } finally {
          if (active) setLoading(false);
        }
      })();
      return () => {
        active = false;
      };
    }, [])
  );

  const effectiveWidth = Math.min(width, containerMaxWidth);
  const chartWidth = isWide ? Math.floor(effectiveWidth / 2) - 62 : Math.max(260, effectiveWidth - 68);

  const totalMileage = vehicles.reduce((acc, v) => acc + (v.mileage || 0), 0);
  const formattedMileage = totalMileage > 1000 ? `${(totalMileage / 1000).toFixed(1)}K km` : `${totalMileage} km`;
  const avgHealth = vehicles.length
    ? Math.round(vehicles.reduce((acc, v) => acc + (v.overallHealth || 100), 0) / vehicles.length)
    : 100;

  const periodLabels =
    activeTab === 'week'
      ? ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
      : activeTab === 'month'
      ? ['W1', 'W2', 'W3', 'W4']
      : ['Q1', 'Q2', 'Q3', 'Q4'];

  const periodMultiplier = activeTab === 'week' ? 1 : activeTab === 'month' ? 4 : 12;

  const healthTrendData = vehicles.length > 0
    ? periodLabels.map((_, i) => Math.min(100, Math.max(50, avgHealth - (periodLabels.length - 1 - i))))
    : periodLabels.map(() => 100);

  const getTripDistanceNumber = (t: any) => {
    if (!t) return 20;
    if (typeof t.distance === 'number') return t.distance;
    return parseFloat(String(t.distance || '20').replace(/[^0-9.]/g, '')) || 20;
  };

  const fuelConsumptionData = trips.length > 0
    ? periodLabels.map((_, i) => Math.max(2, Math.round((getTripDistanceNumber(trips[i % trips.length]) / 14) * (periodMultiplier === 1 ? 1 : periodMultiplier * 0.6))))
    : periodLabels.map(() => 1);

  const tripScoresData = trips.length > 0
    ? periodLabels.map((_, i) => trips[i % trips.length]?.score || 90)
    : periodLabels.map(() => 92);

  const completedCount = trips.filter((t) => t.status === 'Completed' || t.status === 'completed').length;
  const tripSuccessRate = trips.length > 0 ? Math.round((completedCount / trips.length) * 100) : 100;
  const evCount = vehicles.filter((v) => v.fuelType === 'Electric').length;
  const avgEfficiencyLabel = vehicles.length === 0 ? '—' : evCount === vehicles.length ? '6.5' : '16.8';
  const avgEfficiencyUnit = evCount === vehicles.length ? 'km/kWh' : 'km/L average';

  const rankedVehicles = [...vehicles].sort((a, b) => (b.overallHealth || 0) - (a.overallHealth || 0));

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />
      <View pointerEvents="none" style={styles.ambientGlow} />

      <View style={[styles.header, { paddingTop: safeTop, maxWidth: containerMaxWidth, alignSelf: 'center', width: '100%' }]}>
        <View style={styles.headerTopRow}>
          <View>
            <Text style={styles.eyebrow}>FLEET INTELLIGENCE & BI</Text>
            <Text style={styles.title}>Telematics & Analytics</Text>
            <Text style={styles.subtitle}>Real-time performance diagnostics & usage metrics</Text>
          </View>
          <View style={styles.tabRow}>
            {['week', 'month', 'year'].map((t) => (
              <TouchableOpacity
                key={t}
                style={[styles.tab, activeTab === t && styles.tabActive]}
                onPress={() => setActiveTab(t)}
              >
                <Text style={[styles.tabText, activeTab === t && styles.tabTextActive]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: containerMaxWidth }]} showsVerticalScrollIndicator={false}>
          {/* KPI Bento Cards */}
          <View style={[styles.kpiRow, isWide && styles.kpiRowWide]}>
            {[
              { icon: 'shield-checkmark-outline', label: 'Fleet Health', value: `${avgHealth}%`, color: '#10B981', sub: `${vehicles.length} active vehicles`, delta: 'OPTIMAL' },
              { icon: 'speedometer-outline', label: 'Fuel Efficiency', value: avgEfficiencyLabel, color: '#38BDF8', sub: avgEfficiencyUnit, delta: '+2.4%' },
              { icon: 'navigate-outline', label: 'Total Distance', value: formattedMileage, color: '#818CF8', sub: `${trips.length} logged trips`, delta: 'TRACKED' },
              { icon: 'leaf-outline', label: 'CO₂ Saved', value: user?.co2Saved || '0 kg', color: '#FBBF24', sub: 'lifetime total', delta: 'ECO' },
            ].map(({ icon, label, value, color, sub, delta }) => (
              <View key={label} style={[styles.kpiCard, isWide && styles.kpiCardWide]}>
                <View style={styles.kpiTop}>
                  <View style={[styles.kpiIconWrap, { backgroundColor: `${color}1C` }]}>
                    <Ionicons name={icon as any} size={18} color={color} />
                  </View>
                  <View style={[styles.deltaBadge, { borderColor: `${color}40`, backgroundColor: `${color}14` }]}>
                    <Text style={[styles.deltaText, { color }]}>{delta}</Text>
                  </View>
                </View>
                <Text style={[styles.kpiValue, { color }]}>{value}</Text>
                <Text style={styles.kpiLabel}>{label}</Text>
                <Text style={styles.kpiSub}>{sub}</Text>
              </View>
            ))}
          </View>

          {/* Chart Bento Grid */}
          <View style={isWide ? styles.chartsGrid : undefined}>
            <GlassCard style={[styles.chartCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Vehicle Health Diagnostic Trend</Text>
              <Text style={styles.chartSubtitle}>System telemetry trend line across active vehicles</Text>
              <LineChart
                data={{
                  labels: periodLabels,
                  datasets: [{ data: healthTrendData, color: () => '#10B981', strokeWidth: 2.5 }],
                }}
                width={chartWidth}
                height={175}
                chartConfig={{
                  ...baseDarkChartConfig,
                  color: (o = 1) => `rgba(16, 185, 129, ${o})`,
                  propsForDots: { r: '4', strokeWidth: '2', stroke: '#10B981' },
                }}
                bezier
                style={styles.chart}
                withDots
                withShadow={false}
              />
            </GlassCard>

            <GlassCard style={[styles.chartCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Energy / Fuel Usage Index</Text>
              <Text style={styles.chartSubtitle}>Estimated energy & route load consumption</Text>
              <BarChart
                data={{
                  labels: periodLabels,
                  datasets: [{ data: fuelConsumptionData }],
                }}
                width={chartWidth}
                height={175}
                chartConfig={chartConfigIndigo}
                style={styles.chart}
                yAxisLabel=""
                yAxisSuffix="L"
                showValuesOnTopOfBars
              />
            </GlassCard>

            <GlassCard style={[styles.chartCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Trip Efficiency & Safety Ratings</Text>
              <Text style={styles.chartSubtitle}>AI safety & smooth driving score history</Text>
              <LineChart
                data={{
                  labels: periodLabels,
                  datasets: [{ data: tripScoresData, strokeWidth: 2.5 }],
                }}
                width={chartWidth}
                height={175}
                chartConfig={baseDarkChartConfig}
                bezier
                style={styles.chart}
                withShadow={false}
              />
            </GlassCard>

            {/* Fleet Efficiency Leaderboard */}
            <GlassCard style={[styles.chartCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Fleet Readiness Leaderboard</Text>
              <Text style={styles.chartSubtitle}>Live telemetry ranking across registered vehicles</Text>
              {rankedVehicles.length === 0 ? (
                <Text style={styles.chartSubtitle}>No registered fleet vehicles yet.</Text>
              ) : (
                rankedVehicles.slice(0, 4).map((v, i) => (
                  <View key={v._id || v.id || i} style={styles.leaderRow}>
                    <View style={styles.rankBadge}>
                      <Text style={styles.rankText}>#{i + 1}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.leaderName}>{v.name || `${v.brand} ${v.model}`}</Text>
                      <HealthBar value={v.overallHealth || 88} height={5} showValue={false} />
                    </View>
                    <Text style={styles.leaderScore}>{v.overallHealth || 88}%</Text>
                  </View>
                ))
              )}
            </GlassCard>
          </View>

          {/* Bottom Gauges + Executive Summary */}
          <View style={isWide ? styles.chartsGrid : undefined}>
            <GlassCard style={[styles.circleCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Efficiency Indexes</Text>
              <View style={styles.circleRow}>
                <View style={styles.circleItem}>
                  <CircularProgress value={tripSuccessRate} size={86} strokeWidth={8} color="#10B981" />
                  <Text style={styles.circleLabel}>Trip Completion</Text>
                </View>
                <View style={styles.circleItem}>
                  <CircularProgress value={avgHealth} size={86} strokeWidth={8} color="#818CF8" />
                  <Text style={styles.circleLabel}>Overall Health</Text>
                </View>
                <View style={styles.circleItem}>
                  <CircularProgress value={vehicles.length > 0 ? 92 : 100} size={86} strokeWidth={8} color="#38BDF8" />
                  <Text style={styles.circleLabel}>Fuel Economy</Text>
                </View>
              </View>
            </GlassCard>

            <GlassCard style={[styles.summaryCard, isWide && styles.chartCol]}>
              <Text style={styles.chartTitle}>Executive Summary</Text>
              {[
                { icon: 'leaf-outline', label: 'Carbon Offset', value: user?.co2Saved || '0 kg CO₂', color: '#34D399' },
                { icon: 'car-sport-outline', label: 'Fleet Vehicles', value: `${vehicles.length} vehicle(s)`, color: '#38BDF8' },
                { icon: 'navigate-outline', label: 'Total Trips', value: `${user?.totalTrips ?? trips.length} trips`, color: '#A5B4FC' },
                { icon: 'speedometer-outline', label: 'Total Distance', value: formattedMileage, color: '#FBBF24' },
              ].map(({ icon, label, value, color }) => (
                <View key={label} style={styles.summaryRow}>
                  <Ionicons name={icon as any} size={18} color={color} style={{ marginRight: 10 }} />
                  <Text style={styles.summaryLabel}>{label}</Text>
                  <Text style={[styles.summaryValue, { color }]}>{value}</Text>
                </View>
              ))}
            </GlassCard>
          </View>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  ambientGlow: {
    position: 'absolute',
    width: 420,
    height: 420,
    borderRadius: 210,
    backgroundColor: 'rgba(129, 140, 248, 0.09)',
    top: -150,
    right: -120,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    flexWrap: 'wrap',
    gap: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#38BDF8',
    marginBottom: 3,
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  tabRow: {
    flexDirection: 'row',
    backgroundColor: '#0D1526',
    borderRadius: 11,
    padding: 3,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 8,
  },
  tabActive: {
    backgroundColor: '#0EA5E9',
  },
  tabText: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '700',
  },
  tabTextActive: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 10,
    paddingBottom: 40,
    alignSelf: 'center',
    width: '100%',
  },
  kpiRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  kpiRowWide: {
    flexWrap: 'nowrap',
  },
  kpiCard: {
    width: '48%',
    backgroundColor: '#0D1526',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  kpiCardWide: {
    width: undefined,
    flex: 1,
  },
  kpiTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  kpiIconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deltaBadge: {
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  deltaText: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.6,
  },
  kpiValue: {
    fontSize: 20,
    fontWeight: '900',
  },
  kpiLabel: {
    fontSize: 12.5,
    color: '#F8FAFC',
    fontWeight: '700',
    marginTop: 2,
  },
  kpiSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  chartsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginBottom: 14,
  },
  chartCol: {
    width: '49%',
    marginBottom: 0,
  },
  chartCard: {
    marginBottom: 14,
    padding: 16,
  },
  chartTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  chartSubtitle: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginBottom: 10,
    marginTop: 2,
  },
  chart: {
    marginLeft: -12,
    borderRadius: 12,
    marginTop: 4,
  },
  leaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  rankBadge: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rankText: {
    fontSize: 11,
    fontWeight: '900',
    color: '#38BDF8',
  },
  leaderName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 6,
  },
  leaderScore: {
    fontSize: 14,
    fontWeight: '900',
    color: '#34D399',
  },
  circleCard: {
    marginBottom: 14,
    padding: 16,
  },
  circleRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginTop: 14,
  },
  circleItem: {
    alignItems: 'center',
    gap: 6,
  },
  circleLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '700',
  },
  summaryCard: {
    padding: 16,
    marginBottom: 20,
  },
  summaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  summaryLabel: {
    flex: 1,
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  summaryValue: {
    fontSize: 13.5,
    fontWeight: '800',
  },
});
