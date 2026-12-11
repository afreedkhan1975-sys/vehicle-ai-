import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  StatusBar,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import CircularProgress from '../components/CircularProgress';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function ResultScreen({ navigation, route }: any) {
  const safeTop = useSafeTop(8);
  const rawReport = route?.params?.report;
  const initialReport = rawReport && typeof rawReport === 'object' ? rawReport : null;
  const scanId = route?.params?.scanId || initialReport?._id;

  const [report, setReport] = useState<any>(initialReport);
  const [loading, setLoading] = useState(!initialReport || !!initialReport?.errorMessage);

  useEffect(() => {
    let active = true;
    if (initialReport && !initialReport.errorMessage && typeof initialReport.score === 'number') {
      setLoading(false);
      return;
    }

    (async () => {
      try {
        if (scanId && scanId !== '[object Object]') {
          const fetched = await apiService.getScan(String(scanId));
          if (active && fetched) {
            setReport(fetched);
            setLoading(false);
            return;
          }
        }
        if (!initialReport?.errorMessage) {
          const scans = await apiService.getScans();
          if (active && Array.isArray(scans) && scans.length > 0) {
            setReport(scans[0]);
          }
        }
      } catch {
        // Keep null/error state if fetch fails
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [scanId, initialReport]);

  if (loading) {
    return (
      <View style={[styles.container, styles.centerState]}>
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={styles.stateSub}>Loading diagnostic report…</Text>
      </View>
    );
  }

  if (!report || report.errorMessage || typeof report.score !== 'number') {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#050811" />
        <View style={[styles.header, { paddingTop: safeTop }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.title}>Scan Report</Text>
            <Text style={styles.subtitle}>Diagnostic History</Text>
          </View>
        </View>
        <View style={[styles.centerState, { padding: 24 }]}>
          <Ionicons name="document-text-outline" size={44} color="#94A3B8" />
          <Text style={styles.stateTitle}>No Diagnostic Report Available</Text>
          <Text style={styles.stateSub}>
            {report?.errorMessage || 'Run a new vehicle scan or open a saved scan from History.'}
          </Text>
          <TouchableOpacity style={[styles.button, { marginTop: 18, paddingHorizontal: 20 }]} onPress={() => navigation.navigate('History')}>
            <Ionicons name="time-outline" size={18} color="#FFFFFF" />
            <Text style={styles.buttonText}>Open Scan History</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  const score = report.score;
  const status = report.status || (score >= 80 ? 'Safe to Drive' : score >= 60 ? 'Attention Needed' : 'Critical Risk');
  const vehicleName = report.vehicleName || 'Vehicle';
  const powertrainStatus = report.powertrainStatus || 'N/A';
  const brakeHealth = typeof report.brakeHealth === 'number' ? report.brakeHealth : null;
  const batteryHealth = typeof report.batteryHealth === 'number' ? report.batteryHealth : null;
  const odometerKm = typeof report.odometerKm === 'number' ? report.odometerKm : null;
  const recommendation = report.recommendation || 'No diagnostic notes recorded.';

  const isHealthy = score >= 80;
  const badgeColors = isHealthy
    ? { bg: 'rgba(16, 185, 129, 0.16)', border: 'rgba(16, 185, 129, 0.42)', text: '#34D399', icon: '#10B981' }
    : score >= 60
    ? { bg: 'rgba(245, 158, 11, 0.16)', border: 'rgba(245, 158, 11, 0.42)', text: '#FBBF24', icon: '#F59E0B' }
    : { bg: 'rgba(239, 68, 68, 0.16)', border: 'rgba(239, 68, 68, 0.42)', text: '#F87171', icon: '#EF4444' };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Scan Report</Text>
          <Text style={styles.subtitle}>{vehicleName} · {report.scanSource || 'Telematics'}</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        {/* Health Score Hero */}
        <GlassCard style={styles.healthCard} padding={22} glowColor="rgba(14, 165, 233, 0.28)">
          <Text style={styles.healthTitle}>OVERALL VEHICLE HEALTH</Text>
          <View style={{ marginVertical: 12 }}>
            <CircularProgress
              value={score}
              size={122}
              strokeWidth={10}
              color={badgeColors.icon}
            />
          </View>
          <Text style={styles.healthScore}>{score}%</Text>

          <View style={[styles.safeBadge, { backgroundColor: badgeColors.bg, borderColor: badgeColors.border }]}>
            <Ionicons name={isHealthy ? 'checkmark-circle-outline' : 'warning-outline'} size={16} color={badgeColors.icon} />
            <Text style={[styles.safeText, { color: badgeColors.text }]}>{status.toUpperCase()}</Text>
          </View>
        </GlassCard>

        {/* Telemetry Metrics */}
        <View style={styles.grid}>
          <GlassCard style={styles.card} padding={16}>
            <Ionicons name="hardware-chip-outline" size={22} color="#38BDF8" />
            <Text style={styles.cardTitle}>Powertrain</Text>
            <Text style={styles.cardValue}>{powertrainStatus}</Text>
          </GlassCard>

          <GlassCard style={styles.card} padding={16}>
            <Ionicons name="disc-outline" size={22} color="#10B981" />
            <Text style={styles.cardTitle}>Brake System</Text>
            <Text style={styles.cardValue}>
              {brakeHealth != null ? `${brakeHealth >= 80 ? 'Good' : 'Inspect'} (${brakeHealth}%)` : 'N/A'}
            </Text>
            {brakeHealth != null && <View style={{ marginTop: 8 }}><HealthBar value={brakeHealth} color="#10B981" showValue={false} height={5} /></View>}
          </GlassCard>

          <GlassCard style={styles.card} padding={16}>
            <Ionicons name="battery-charging-outline" size={22} color="#818CF8" />
            <Text style={styles.cardTitle}>Battery Unit</Text>
            <Text style={styles.cardValue}>
              {batteryHealth != null ? `${batteryHealth >= 80 ? 'Optimal' : 'Check'} (${batteryHealth}%)` : 'N/A'}
            </Text>
            {batteryHealth != null && <View style={{ marginTop: 8 }}><HealthBar value={batteryHealth} color="#818CF8" showValue={false} height={5} /></View>}
          </GlassCard>

          <GlassCard style={styles.card} padding={16}>
            <Ionicons name="speedometer-outline" size={22} color="#F59E0B" />
            <Text style={styles.cardTitle}>Odometer</Text>
            <Text style={styles.cardValue}>
              {odometerKm != null
                ? odometerKm >= 1000
                  ? `${(odometerKm / 1000).toFixed(1)}k km`
                  : `${odometerKm} km`
                : 'N/A'}
            </Text>
          </GlassCard>
        </View>

        {/* AI Recommendations */}
        <GlassCard style={styles.alertCard} padding={18}>
          <View style={styles.alertHeader}>
            <Ionicons name="sparkles-outline" size={18} color="#38BDF8" />
            <Text style={styles.alertTitle}>AI Telematics Recommendation</Text>
          </View>
          <Text style={styles.alertText}>{recommendation}</Text>
        </GlassCard>

        {/* Action Buttons */}
        <TouchableOpacity style={[styles.button, { backgroundColor: '#111C33', borderWidth: 1, borderColor: 'rgba(56, 189, 248, 0.35)', marginBottom: 10 }]} onPress={() => navigation.navigate('Maintenance')} activeOpacity={0.85}>
          <Ionicons name="construct-outline" size={18} color="#38BDF8" />
          <Text style={[styles.buttonText, { color: '#38BDF8' }]}>Schedule Preventive Inspection</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.button} onPress={() => navigation.navigate('Main')} activeOpacity={0.85}>
          <Ionicons name="home-outline" size={18} color="#FFFFFF" />
          <Text style={styles.buttonText}>Return to Fleet Dashboard</Text>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stateTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 12,
  },
  stateSub: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 20 : 45,
    paddingBottom: 14,
    backgroundColor: '#0D1526',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  backBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  healthCard: {
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  healthTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
    letterSpacing: 0.5,
  },
  healthScore: {
    fontSize: 48,
    fontWeight: '800',
    color: '#38BDF8',
    marginVertical: 4,
  },
  safeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 20,
  },
  safeText: {
    fontWeight: '700',
    fontSize: 12,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  card: {
    width: '48%',
  },
  cardTitle: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 6,
  },
  cardValue: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 2,
  },
  alertCard: {
    marginBottom: 20,
  },
  alertHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  alertText: {
    fontSize: 13,
    color: '#64748B',
    lineHeight: 20,
  },
  button: {
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
