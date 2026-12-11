import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, RefreshControl, Platform, Alert } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function TripsScreen({ navigation }: any) {
  const safeTop = useSafeTop(6);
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

  const handleCompleteTrip = async (trip: any) => {
    const id = trip._id || trip.id;
    if (!id) return;
    try {
      await apiService.updateTrip(id, { status: 'Completed' });
      loadTrips();
    } catch {
      if (Platform.OS === 'web') window.alert('Could not update trip status.');
      else Alert.alert('Error', 'Could not update trip status.');
    }
  };

  const handleDeleteTrip = async (trip: any) => {
    const id = trip._id || trip.id;
    if (!id) return;
    const doDelete = async () => {
      try {
        await apiService.deleteTrip(id);
        setTrips((prev) => prev.filter((t) => (t._id || t.id) !== id));
      } catch {
        if (Platform.OS === 'web') window.alert('Failed to delete trip.');
        else Alert.alert('Error', 'Failed to delete trip.');
      }
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Remove trip ${trip.from} → ${trip.to}?`)) doDelete();
    } else {
      Alert.alert('Delete Trip', `Remove trip ${trip.from} → ${trip.to}?`, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: doDelete },
      ]);
    }
  };

  const completedTrips = trips.filter((t) => t.status === 'Completed' || t.status === 'completed');
  const upcomingTrips = trips.filter((t) => t.status === 'Planned' || t.status === 'planned');
  const avgScore = trips.length > 0
    ? Math.round(trips.reduce((acc, t) => acc + (t.score || 0), 0) / trips.length)
    : 0;

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#38BDF8" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <Text style={styles.title}>Trips & Routes</Text>
        <Text style={styles.subtitle}>{trips.length} total logged journeys & predictions</Text>
        <View style={styles.summaryRow}>
          {[
            { icon: 'checkmark-circle-outline', label: 'Completed', value: completedTrips.length, color: '#10B981' },
            { icon: 'calendar-outline', label: 'Upcoming', value: upcomingTrips.length, color: '#38BDF8' },
            { icon: 'star-outline', label: 'Avg Score', value: `${avgScore}%`, color: '#6366F1' },
          ].map(({ icon, label, value, color }) => (
            <View key={label} style={styles.summaryItem}>
              <Ionicons name={icon as any} size={18} color={color} />
              <Text style={[styles.summaryValue, { color }]}>{value}</Text>
              <Text style={styles.summaryLabel}>{label}</Text>
            </View>
          ))}
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scroll}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => loadTrips(true)} tintColor="#0284C7" />
        }
      >
        {/* Upcoming */}
        <Text style={styles.sectionTitle}>Upcoming Planned Trips</Text>
        {upcomingTrips.length === 0 ? (
          <Text style={styles.emptyText}>No upcoming planned trips</Text>
        ) : (
          upcomingTrips.map((trip) => (
            <GlassCard key={trip._id || trip.id} style={styles.tripCard} padding={16}>
              <View style={styles.tripHeader}>
                <View style={styles.routeRow}>
                  <Ionicons name="radio-button-on" size={12} color="#10B981" />
                  <Text style={styles.city}>{trip.from}</Text>
                  <View style={styles.dotLine} />
                  <Ionicons name="location" size={12} color="#EF4444" />
                  <Text style={styles.city}>{trip.to}</Text>
                </View>
                <View style={styles.scoreBadge}>
                  <Text style={styles.scoreText}>{trip.score || 0}% Score</Text>
                </View>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>Date: {trip.date}</Text>
                <Text style={styles.metaItem}>Time: {trip.time || 'TBD'}</Text>
                <Text style={styles.metaItem}>
                  {trip.distance ? `Dist: ${typeof trip.distance === 'number' ? `${trip.distance} km` : (String(trip.distance).endsWith('km') ? trip.distance : `${trip.distance} km`)}` : `Vehicle: ${trip.vehicle || 'Tesla Model 3'}`}
                </Text>
              </View>
              {trip.cost || trip.fuelCost ? (
                <View style={[styles.tripMeta, { marginTop: -4 }]}>
                  <Text style={[styles.metaItem, { color: '#38BDF8', fontWeight: '700' }]}>
                    Cost: {typeof trip.fuelCost === 'number' ? `₹${trip.fuelCost.toLocaleString()}` : (trip.cost || `₹${trip.fuelCost}`)}
                  </Text>
                  <Text style={styles.metaItem}>Route: {trip.routeSelected || 'Expressway'}</Text>
                </View>
              ) : null}
              <View style={styles.tripActions}>
                <TouchableOpacity style={styles.tripBtn} onPress={() => navigation.navigate('TripPlanner')}>
                  <Ionicons name="sparkles-outline" size={14} color="#38BDF8" />
                  <Text style={styles.tripBtnText}>Re-Analyze</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tripBtn, { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.35)', marginLeft: 8 }]}
                  onPress={() => handleCompleteTrip(trip)}
                >
                  <Ionicons name="checkmark-circle-outline" size={14} color="#34D399" />
                  <Text style={[styles.tripBtnText, { color: '#34D399' }]}>Complete</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.tripBtn, { backgroundColor: 'rgba(239, 68, 68, 0.14)', borderColor: 'rgba(239, 68, 68, 0.35)', marginLeft: 8 }]}
                  onPress={() => handleDeleteTrip(trip)}
                >
                  <Ionicons name="trash-outline" size={14} color="#F87171" />
                </TouchableOpacity>
              </View>
            </GlassCard>
          ))
        )}

        {/* History */}
        <Text style={[styles.sectionTitle, { marginTop: 16 }]}>Completed Trip History</Text>
        {completedTrips.length === 0 ? (
          <Text style={styles.emptyText}>No trip history recorded</Text>
        ) : (
          completedTrips.map((trip) => (
            <GlassCard key={trip._id || trip.id} style={styles.tripCard} padding={16}>
              <View style={styles.tripHeader}>
                <View style={styles.routeRow}>
                  <Ionicons name="radio-button-on" size={12} color="#64748B" />
                  <Text style={styles.city}>{trip.from}</Text>
                  <View style={styles.dotLine} />
                  <Ionicons name="location" size={12} color="#38BDF8" />
                  <Text style={styles.city}>{trip.to}</Text>
                </View>
                <View style={[styles.scoreBadge, { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.35)' }]}>
                  <Text style={[styles.scoreText, { color: '#34D399' }]}>{trip.score || 0}%</Text>
                </View>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>Date: {trip.date}</Text>
                <Text style={styles.metaItem}>Dist: {typeof trip.distance === 'number' ? `${trip.distance} km` : (trip.distance ? (String(trip.distance).endsWith('km') ? trip.distance : `${trip.distance} km`) : '—')}</Text>
                <Text style={styles.metaItem}>Duration: {trip.duration || '—'}</Text>
              </View>
              <View style={styles.tripMeta}>
                <Text style={styles.metaItem}>Weather: {trip.weather || 'Clear'}</Text>
                <Text style={[styles.metaItem, { color: '#38BDF8', fontWeight: '700' }]}>
                  Cost: {typeof trip.fuelCost === 'number' ? `₹${trip.fuelCost.toLocaleString()}` : (trip.cost || (trip.fuelCost ? `₹${trip.fuelCost}` : '—'))}
                </Text>
                <View style={styles.completedBadge}>
                  <Ionicons name="checkmark-circle" size={13} color="#10B981" />
                  <Text style={styles.completedText}> Completed</Text>
                </View>
              </View>
            </GlassCard>
          ))
        )}

        <TouchableOpacity
          style={styles.planTripBtnWrap}
          onPress={() => navigation.navigate('TripPlanner')}
          activeOpacity={0.85}
        >
          <LinearGradient colors={['#0284C7', '#2563EB']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.planTripGrad}>
            <Ionicons name="navigate-outline" size={20} color="#FFFFFF" />
            <Text style={styles.planTripText}>Plan & Analyze New Route</Text>
          </LinearGradient>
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
  header: {
    paddingHorizontal: 20,
    paddingTop: Platform.OS === 'web' ? 20 : 45,
    paddingBottom: 16,
  },
  title: {
    fontSize: 24,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
    marginBottom: 14,
  },
  summaryRow: {
    flexDirection: 'row',
    gap: 10,
  },
  summaryItem: {
    flex: 1,
    alignItems: 'center',
    backgroundColor: '#0D1526',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  summaryValue: {
    fontSize: 16,
    fontWeight: '800',
    marginVertical: 2,
  },
  summaryLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '500',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  tripCard: {
    marginBottom: 10,
  },
  tripHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  routeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  city: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  dotLine: {
    flex: 1,
    height: 1,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(148, 163, 184, 0.24)',
    maxWidth: 40,
  },
  scoreBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  scoreText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
  tripMeta: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 4,
    flexWrap: 'wrap',
  },
  metaItem: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '500',
  },
  completedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  completedText: {
    fontSize: 11,
    color: '#10B981',
    fontWeight: '700',
  },
  tripActions: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 8,
  },
  tripBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  tripBtnText: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '700',
  },
  planTripBtnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 14,
    marginBottom: 20,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
  },
  planTripGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    gap: 8,
  },
  planTripText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyText: {
    fontSize: 13,
    color: '#64748B',
    fontStyle: 'italic',
    marginBottom: 12,
  },
});
