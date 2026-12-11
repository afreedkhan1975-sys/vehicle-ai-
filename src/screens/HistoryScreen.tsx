import React, { useState, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  StatusBar,
  Platform,
  ActivityIndicator,
  RefreshControl,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function HistoryScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [scans, setScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadScans = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await apiService.getScans();
      setScans(data || []);
    } catch (err) {
      console.error('Failed to load scan history:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadScans();
    }, [loadScans])
  );

  const getColor = (score: number) => {
    if (score >= 80) return '#10B981';
    if (score >= 60) return '#F59E0B';
    return '#EF4444';
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Scan History</Text>
          <Text style={styles.subtitle}>AI vehicle diagnostic reports ({scans.length})</Text>
        </View>
        <TouchableOpacity style={styles.scanBtn} onPress={() => navigation.navigate('Scan')}>
          <Ionicons name="add" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scroll}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => loadScans(true)} tintColor="#0284C7" />}
        >
          {scans.length === 0 ? (
            <GlassCard style={styles.emptyCard} padding={24}>
              <Ionicons name="pulse-outline" size={40} color="#94A3B8" />
              <Text style={styles.emptyTitle}>No Diagnostic Scans Yet</Text>
              <Text style={styles.emptySub}>Run an AI Vehicle Scan to build your fleet's diagnostic timeline.</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('Scan')}>
                <Text style={styles.emptyBtnText}>Start First Scan</Text>
              </TouchableOpacity>
            </GlassCard>
          ) : (
            scans.map((item, index) => {
              const color = getColor(item.score ?? 85);
              const dateLabel = item.createdAt ? new Date(item.createdAt).toLocaleDateString() : 'Recent';
              return (
                <TouchableOpacity
                  key={item._id || index}
                  activeOpacity={0.85}
                  onPress={() => navigation.navigate('Result', { scanId: item._id, report: item })}
                >
                  <GlassCard style={styles.card} padding={16}>
                    <View style={styles.topRow}>
                      <View style={{ flex: 1 }}>
                        <Text style={styles.vehicle}>{item.vehicleName}</Text>
                        <Text style={styles.date}>{dateLabel} · {item.scanSource || 'telemetry'}</Text>
                      </View>
                      <View style={[styles.scoreBadge, { backgroundColor: color + '18', borderColor: color + '44' }]}>
                        <Text style={[styles.scoreBadgeText, { color }]}>{item.score}%</Text>
                      </View>
                    </View>

                    <View style={styles.scoreSection}>
                      <Text style={styles.metaText}>Powertrain: {item.powertrainStatus || 'Operational'}</Text>
                      <Text style={[styles.risk, { color }]}>{item.riskLevel || 'LOW RISK'}</Text>
                    </View>

                    <View style={styles.aiBox}>
                      <Ionicons name="sparkles" size={16} color="#38BDF8" />
                      <Text style={styles.aiText} numberOfLines={2}>{item.recommendation}</Text>
                    </View>
                  </GlassCard>
                </TouchableOpacity>
              );
            })
          )}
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
  scanBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#0284C7',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scroll: {
    padding: 20,
    paddingBottom: 40,
    maxWidth: 640,
    width: '100%',
    alignSelf: 'center',
  },
  emptyCard: {
    alignItems: 'center',
    marginTop: 20,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  emptyBtn: {
    backgroundColor: '#0284C7',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyBtnText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  card: {
    marginBottom: 12,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  vehicle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '800',
  },
  date: {
    color: '#64748B',
    fontSize: 12,
    marginTop: 2,
  },
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  scoreBadgeText: {
    fontSize: 14,
    fontWeight: '800',
  },
  scoreSection: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  metaText: {
    color: '#94A3B8',
    fontSize: 12,
    fontWeight: '600',
  },
  risk: {
    fontSize: 12,
    fontWeight: '800',
  },
  aiBox: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  aiText: {
    color: '#CBD5E1',
    flex: 1,
    fontSize: 12,
    lineHeight: 18,
  },
});
