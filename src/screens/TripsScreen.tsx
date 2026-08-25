import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';

export default function TripsScreen({ navigation }: any) {
  const [trips, setTrips] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const loadTrips = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await apiService.getTrips();
      setTrips(data || []);
    } catch (err) {
      console.error('Failed to load trips:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadTrips();
    }, [loadTrips])
  );

  const completedTrips = trips.filter((t) => t.status === 'Completed' || t.status === 'completed');
  const upcomingTrips = trips.filter((t) => t.status === 'Planned' || t.status === 'planned');
  const avgScore = trips.length > 0
    ? Math.round(trips.reduce((acc, t) => acc + (t.score || 0), 0) / trips.length)
    : 0;

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <Text style={styles.title}>My Trips</Text>
        <Text style={styles.subtitle}>{trips.length} total trips registered</Text>
        <View style={styles.summaryRow}>
          {[
            { icon: '✅', label: 'Completed', value: completedTrips.length, color: Colors.success },
            { icon: '📅', label: 'Upcoming', value: upcomingTrips.length, color: Colors.primary },
            { icon: '⭐', label: 'Avg Score', value: `${avgScore}%`, color: Colors.secondary },
          ].map(({ icon, label, value, color }) => (
            <View key={label} style={[styles.summaryItem, { borderColor: color + '33' }]}>
              <Text style={styles.summaryIcon}>{icon}</Text>
              <Text style={[styles.summaryValue, { color }]}>{value}</Text>
              <Text style={styles.summaryLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Upcoming */}
        <Text style={styles.sectionTitle}>📅 Upcoming Trips</Text>
        {upcomingTrips.length === 0 ? (
          <Text style={styles.emptyText}>No upcoming planned trips</Text>
        ) : (
          upcomingTrips.map((trip) => (
            <GlassCard key={trip._id || trip.id} style={styles.tripCard} padding={16}>
              <View style={styles.tripHeader}>
                <View style={styles.routeRow}>
                  <Ionicons name="radio-button-on" size={12} color={Colors.success} />
                  <Text style={styles.city}>{trip.from}</Text>
                  <View style={styles.dotLine} />
                  <Ionicons name="location" size={12} color={Colors.danger} />
                  <Text style={styles.city}>{trip.to}</Text>
                </View>
                <View style={[styles.scoreBadge, { borderColor: Colors.success + '55', backgroundColor: Colors.success + '15' }]}>
                  <Text style={[styles.scoreText, { color: Colors.success }]}>{trip.score || 0}%</Text>
                </View>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>🗓 {trip.date}</Text>
                <Text style={styles.metaItem}>🕐 {trip.time || 'TBD'}</Text>
                <Text style={styles.metaItem}>🚗 {trip.vehicle || 'Tesla Model 3'}</Text>
              </View>
              <View style={styles.tripActions}>
                <TouchableOpacity style={styles.tripBtn} onPress={() => navigation.navigate('TripPlanner')}>
                  <Text style={styles.tripBtnText}>🤖 Re-Analyze</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.tripBtn, styles.dangerBtn]}>
                  <Text style={styles.dangerBtnText}>🗑 Cancel</Text>
                </TouchableOpacity>
              </View>
            </GlassCard>
          ))
        )}

        {/* History */}
        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>🕐 Trip History</Text>
        {completedTrips.length === 0 ? (
          <Text style={styles.emptyText}>No trip history recorded</Text>
        ) : (
          completedTrips.map((trip) => (
            <GlassCard key={trip._id || trip.id} style={styles.tripCard} padding={16}>
              <View style={styles.tripHeader}>
                <View style={styles.routeRow}>
                  <Ionicons name="radio-button-on" size={12} color={Colors.textMuted} />
                  <Text style={styles.city}>{trip.from}</Text>
                  <View style={styles.dotLine} />
                  <Ionicons name="location" size={12} color={Colors.primary} />
                  <Text style={styles.city}>{trip.to}</Text>
                </View>
                <View style={[styles.scoreBadge, {
                  borderColor: ((trip.score || 0) >= 85 ? Colors.success : Colors.primary) + '55',
                  backgroundColor: ((trip.score || 0) >= 85 ? Colors.success : Colors.primary) + '15',
                }]}>
                  <Text style={[styles.scoreText, { color: (trip.score || 0) >= 85 ? Colors.success : Colors.primary }]}>{trip.score || 0}%</Text>
                </View>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>📅 {trip.date}</Text>
                <Text style={styles.metaItem}>📍 {trip.distance} km</Text>
                <Text style={styles.metaItem}>⏱ {trip.duration}</Text>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>⛅ {trip.weather || 'Unknown'}</Text>
                <Text style={[styles.metaItem, { color: Colors.primary }]}>💰 ₹{trip.fuelCost?.toLocaleString()}</Text>
                <View style={[styles.completedBadge]}>
                  <Ionicons name="checkmark-circle" size={12} color={Colors.success} />
                  <Text style={styles.completedText}> Completed</Text>
                </View>
              </View>
            </GlassCard>
          ))
        )}

        <TouchableOpacity
          style={styles.planTripBtn}
          onPress={() => navigation.navigate('TripPlanner')}
        >
          <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.planTripGrad}>
            <Text style={styles.planTripIcon}>🛣️</Text>
            <Text style={styles.planTripText}>Plan New Trip</Text>
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 20 },
  title: { ...Typography.h2, color: Colors.textPrimary },
  subtitle: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2, marginBottom: 16 },
  summaryRow: { flexDirection: 'row', gap: 10 },
  summaryItem: { flex: 1, alignItems: 'center', backgroundColor: Colors.card, borderRadius: Radius.lg, padding: 12, borderWidth: 1 },
  summaryIcon: { fontSize: 20, marginBottom: 4 },
  summaryValue: { fontSize: 18, fontWeight: '800' },
  summaryLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 100 },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 12 },
  tripCard: { marginBottom: 10 },
  tripHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 6, flex: 1 },
  city: { ...Typography.bodyBold, color: Colors.textPrimary },
  dotLine: { flex: 1, height: 1, borderWidth: 1, borderStyle: 'dashed', borderColor: Colors.textMuted, maxWidth: 40 },
  scoreBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1 },
  scoreText: { fontSize: 12, fontWeight: '800' },
  tripMeta: { flexDirection: 'row', gap: 12, marginBottom: 4, flexWrap: 'wrap' },
  metaItem: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '500' },
  completedBadge: { flexDirection: 'row', alignItems: 'center' },
  completedText: { ...Typography.tiny, color: Colors.success, fontWeight: '700' },
  tripActions: { flexDirection: 'row', gap: 10, marginTop: 10 },
  tripBtn: { flex: 1, paddingVertical: 8, borderRadius: Radius.md, backgroundColor: Colors.primary + '15', borderWidth: 1, borderColor: Colors.primary + '44', alignItems: 'center' },
  tripBtnText: { ...Typography.tiny, color: Colors.primary, fontWeight: '700' },
  dangerBtn: { backgroundColor: Colors.danger + '12', borderColor: Colors.danger + '33' },
  dangerBtnText: { ...Typography.tiny, color: Colors.danger, fontWeight: '700' },
  planTripBtn: { borderRadius: Radius.xl, overflow: 'hidden', marginTop: 10, marginBottom: 20 },
  planTripGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 18, gap: 10 },
  planTripIcon: { fontSize: 22 },
  planTripText: { fontSize: 16, fontWeight: '700', color: '#fff' },
  emptyText: { ...Typography.body, color: Colors.textMuted, fontStyle: 'italic', marginBottom: 12 },
});
