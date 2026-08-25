import React, { useState, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, Dimensions, ActivityIndicator, RefreshControl, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GlassCard from '../components/GlassCard';
import CircularProgress from '../components/CircularProgress';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';

const { width } = Dimensions.get('window');

const QUICK_ACTIONS = [
  { icon: '🤖', label: 'AI Analyze', color: Colors.primary, screen: 'TripPlanner' },
  { icon: '🚗', label: 'My Garage', color: Colors.secondary, screen: 'Garage' },
  { icon: '🛣️', label: 'Plan Trip', color: Colors.success, screen: 'TripPlanner' },
  { icon: '🔧', label: 'Maintenance', color: '#8B5CF6', screen: 'Maintenance' },
  { icon: '⛽', label: 'Fuel Cost', color: Colors.danger, screen: 'FuelCost' },
  { icon: '💬', label: 'AI Chat', color: Colors.primary, screen: 'AIChat' },
];

// ─── Dynamic greeting based on time ─────────────────────────────────────────
function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning 🌅';
  if (h < 17) return 'Good Afternoon ☀️';
  if (h < 20) return 'Good Evening 🌆';
  return 'Good Night 🌙';
}

// ─── Reverse geocode using OpenStreetMap Nominatim (free, no API key) ─────────
async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=14&addressdetails=1`;
    const res = await fetch(url, {
      headers: { 'Accept-Language': 'en', 'User-Agent': 'AeroTwinAI/1.0' },
    });
    const data = await res.json();
    const addr = data.address || {};
    // Build a nice short label: suburb/neighbourhood + city/town
    const parts = [
      addr.suburb || addr.neighbourhood || addr.quarter || addr.village || addr.hamlet,
      addr.city || addr.town || addr.county || addr.state_district,
    ].filter(Boolean);
    return parts.length > 0 ? parts.join(', ') : (data.display_name?.split(',')[0] ?? 'Unknown');
  } catch {
    return 'Location unavailable';
  }
}

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuth();

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [trips, setTrips] = useState<any[]>([]);
  const [maintenance, setMaintenance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Location state
  const [locationLabel, setLocationLabel] = useState<string>('Locating…');
  const [locationLoading, setLocationLoading] = useState(true);

  // ── Fetch live data ────────────────────────────────────────────────────────
  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [v, t, m] = await Promise.all([
        apiService.getVehicles(),
        apiService.getTrips(),
        apiService.getMaintenance(),
      ]);
      setVehicles(v);
      setTrips(t);
      setMaintenance(m);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  // ── Get real GPS location + reverse geocode ─────────────────────────────────
  // Uses browser Geolocation on web, expo-location on native
  const fetchLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      if (Platform.OS === 'web') {
        // Browser native Geolocation API
        if (!navigator?.geolocation) {
          setLocationLabel('Geolocation not supported');
          setLocationLoading(false);
          return;
        }
        navigator.geolocation.getCurrentPosition(
          async (position) => {
            const label = await reverseGeocode(
              position.coords.latitude,
              position.coords.longitude,
            );
            setLocationLabel(label);
            setLocationLoading(false);
          },
          () => {
            setLocationLabel('Location permission denied');
            setLocationLoading(false);
          },
          { enableHighAccuracy: true, timeout: 10000 },
        );
      } else {
        // Native: use expo-location dynamically to avoid web bundler issues
        const ExpoLocation = await import('expo-location');
        const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          setLocationLabel('Location permission denied');
          setLocationLoading(false);
          return;
        }
        const pos = await ExpoLocation.getCurrentPositionAsync({
          accuracy: ExpoLocation.Accuracy.Balanced,
        });
        const label = await reverseGeocode(pos.coords.latitude, pos.coords.longitude);
        setLocationLabel(label);
        setLocationLoading(false);
      }
    } catch {
      setLocationLabel('Unable to get location');
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLocation();
  }, [fetchLocation]);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  // ── Loading Screen ─────────────────────────────────────────────────────────
  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={[Typography.caption, { color: Colors.textSecondary, marginTop: 12 }]}>
          Loading dashboard…
        </Text>
      </View>
    );
  }

  const vehicle = vehicles[0] ?? null;

  // ── Computed health overview from real vehicle data ────────────────────────
  const healthCards = vehicle ? [
    { icon: '🔋', label: 'Battery', value: `${vehicle.batteryHealth ?? 0}%`, color: Colors.secondary },
    { icon: '🔧', label: 'Brakes', value: `${vehicle.brakeHealth ?? 0}%`, color: Colors.success },
    { icon: '⚙️', label: 'Engine', value: `${vehicle.engineHealth ?? 0}%`, color: Colors.primary },
    { icon: '⚫', label: 'Tyres', value: `${vehicle.tyreHealth ?? 0}%`, color: '#8B5CF6' },
    { icon: '🛡️', label: 'Overall', value: `${vehicle.overallHealth ?? 0}%`, color: Colors.success },
  ] : [];

  // ── Overall readiness from vehicle health ─────────────────────────────────
  const readinessScore = vehicle
    ? Math.round(
        ((vehicle.engineHealth ?? 0) +
          (vehicle.batteryHealth ?? 0) +
          (vehicle.brakeHealth ?? 0) +
          (vehicle.tyreHealth ?? 0)) / 4
      )
    : 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor={Colors.background} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => { loadData(true); fetchLocation(); }}
            tintColor={Colors.primary}
            colors={[Colors.primary]}
          />
        }
      >
        {/* ── Header ── */}
        <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <Text style={styles.greeting}>{getGreeting()}</Text>
              <Text style={styles.userName}>{user?.name || 'User'}</Text>
              <TouchableOpacity style={styles.locationRow} onPress={fetchLocation}>
                <Ionicons name="location" size={12} color={Colors.secondary} />
                {locationLoading ? (
                  <ActivityIndicator size="small" color={Colors.secondary} style={{ marginLeft: 4 }} />
                ) : (
                  <Text style={styles.location} numberOfLines={1}> {locationLabel}</Text>
                )}
              </TouchableOpacity>
            </View>
            <TouchableOpacity onPress={() => navigation.navigate('Notifications')} style={styles.notifBtn}>
              <Ionicons name="notifications-outline" size={22} color={Colors.textPrimary} />
              {maintenance.some((m) => m.priority === 'High') && <View style={styles.notifDot} />}
            </TouchableOpacity>
          </View>

          {/* ── Location Info Banner (replaces static weather) ── */}
          <TouchableOpacity onPress={() => navigation.navigate('Weather')}>
            <LinearGradient colors={['#1E3A5F', '#0F2744']} style={styles.locationBanner}>
              <View style={styles.bannerLeft}>
                <Text style={styles.bannerIcon}>📍</Text>
                <View>
                  <Text style={styles.bannerTitle}>Your Location</Text>
                  <Text style={styles.bannerValue} numberOfLines={2}>
                    {locationLoading ? 'Detecting…' : locationLabel}
                  </Text>
                  <Text style={styles.bannerSub}>Tap for weather & road conditions</Text>
                </View>
              </View>
              <View style={styles.bannerRight}>
                <View style={styles.bannerStat}>
                  <Text style={styles.bannerStatIcon}>🚗</Text>
                  <Text style={styles.bannerStatVal}>{vehicles.length}</Text>
                  <Text style={styles.bannerStatLbl}>Vehicles</Text>
                </View>
                <View style={styles.bannerStat}>
                  <Text style={styles.bannerStatIcon}>🛣️</Text>
                  <Text style={styles.bannerStatVal}>{trips.length}</Text>
                  <Text style={styles.bannerStatLbl}>Trips</Text>
                </View>
                <View style={styles.bannerStat}>
                  <Text style={styles.bannerStatIcon}>🔧</Text>
                  <Text style={styles.bannerStatVal}>{maintenance.filter((m) => m.priority === 'High').length}</Text>
                  <Text style={styles.bannerStatLbl}>Urgent</Text>
                </View>
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </LinearGradient>

        {/* ── Active Vehicle Health ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Active Vehicle</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Garage')}>
              <Text style={styles.seeAll}>Switch →</Text>
            </TouchableOpacity>
          </View>

          {vehicle ? (
            <GlassCard style={styles.vehicleCard}>
              <View style={styles.vcHeader}>
                <View style={styles.vcInfo}>
                  <Text style={styles.vcName}>{vehicle.name}</Text>
                  <Text style={styles.vcSub}>{vehicle.brand} {vehicle.model} · {vehicle.year}</Text>
                  <View style={[
                    styles.statusPill,
                    { backgroundColor: vehicle.status === 'Ready' ? Colors.success + '22' : Colors.warning + '22',
                      borderColor: vehicle.status === 'Ready' ? Colors.success : Colors.warning }
                  ]}>
                    <Text style={[styles.statusText, { color: vehicle.status === 'Ready' ? Colors.success : Colors.warning }]}>
                      ● {vehicle.status || 'Ready'}
                    </Text>
                  </View>
                </View>
                <CircularProgress value={vehicle.overallHealth ?? 0} size={90} fontSize={20} label="Health" />
              </View>
              <View style={styles.healthBars}>
                <View style={styles.healthCol}>
                  <HealthBar label="⚙️ Engine" value={vehicle.engineHealth ?? 0} />
                  <HealthBar label="🔋 Battery" value={vehicle.batteryHealth ?? 0} />
                </View>
                <View style={styles.healthCol}>
                  <HealthBar label="🔧 Brakes" value={vehicle.brakeHealth ?? 0} />
                  <HealthBar label="⚫ Tyres" value={vehicle.tyreHealth ?? 0} />
                </View>
              </View>
            </GlassCard>
          ) : (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🚗</Text>
              <Text style={styles.emptyTitle}>No Vehicle Added</Text>
              <Text style={styles.emptySubtitle}>Add your first vehicle to see health stats</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('AddVehicle')}>
                <Text style={styles.emptyBtnText}>+ Add Vehicle</Text>
              </TouchableOpacity>
            </GlassCard>
          )}
        </View>

        {/* ── Vehicle Readiness Score (only if vehicle exists) ── */}
        {vehicle && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Vehicle Readiness</Text>
            <TouchableOpacity onPress={() => navigation.navigate('TripPlanner')}>
              <LinearGradient colors={['#1A2F1A', '#0F1F0F']} style={styles.readinessCard}>
                <View style={styles.readinessLeft}>
                  <Text style={styles.readinessTitle}>🛣️ Ready to Travel?</Text>
                  <Text style={styles.readinessSubtitle}>{vehicle.name}</Text>
                  <View style={styles.readinessBadge}>
                    <Ionicons
                      name={readinessScore >= 80 ? 'checkmark-circle' : 'warning'}
                      size={14}
                      color={readinessScore >= 80 ? Colors.success : Colors.warning}
                    />
                    <Text style={[
                      styles.readinessBadgeText,
                      { color: readinessScore >= 80 ? Colors.success : Colors.warning }
                    ]}>
                      {readinessScore >= 80 ? ' Vehicle Ready for Travel' : ' Check Vehicle Before Travel'}
                    </Text>
                  </View>
                  <View style={styles.readinessStats}>
                    <Text style={styles.readinessStat}>📍 {vehicle.mileage?.toLocaleString() ?? '—'} km</Text>
                    <Text style={styles.readinessStat}>🛢️ {vehicle.fuelType ?? '—'}</Text>
                    <Text style={styles.readinessStat}>🏷️ {vehicle.plateNumber ?? '—'}</Text>
                  </View>
                </View>
                <CircularProgress value={readinessScore} size={84} fontSize={18} />
              </LinearGradient>
            </TouchableOpacity>
          </View>
        )}

        {/* ── Quick Actions ── */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.actionsGrid}>
            {QUICK_ACTIONS.map((action) => (
              <TouchableOpacity
                key={action.label}
                style={styles.actionBtn}
                onPress={() => navigation.navigate(action.screen)}
              >
                <LinearGradient
                  colors={[action.color + '22', action.color + '11']}
                  style={[styles.actionGradient, { borderColor: action.color + '33' }]}
                >
                  <Text style={styles.actionIcon}>{action.icon}</Text>
                  <Text style={styles.actionLabel}>{action.label}</Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* ── Health Overview (only if vehicle) ── */}
        {vehicle && healthCards.length > 0 && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Health Overview</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.cardsScroll}>
              {healthCards.map(({ icon, label, value, color }) => (
                <View key={label} style={[styles.dashCard, { borderColor: color + '33' }]}>
                  <LinearGradient colors={[color + '22', 'transparent']} style={styles.dashCardGrad}>
                    <Text style={styles.dashCardIcon}>{icon}</Text>
                    <Text style={[styles.dashCardValue, { color }]}>{value}</Text>
                    <Text style={styles.dashCardLabel}>{label}</Text>
                  </LinearGradient>
                </View>
              ))}
            </ScrollView>
          </View>
        )}

        {/* ── Recent Trips ── */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Recent Trips</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Trips')}>
              <Text style={styles.seeAll}>See All →</Text>
            </TouchableOpacity>
          </View>

          {trips.length === 0 ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>🛣️</Text>
              <Text style={styles.emptyTitle}>No Trips Yet</Text>
              <Text style={styles.emptySubtitle}>Your completed trips will appear here</Text>
              <TouchableOpacity style={styles.emptyBtn} onPress={() => navigation.navigate('TripPlanner')}>
                <Text style={styles.emptyBtnText}>Plan a Trip</Text>
              </TouchableOpacity>
            </GlassCard>
          ) : (
            trips.slice(0, 3).map((trip) => (
              <GlassCard key={trip._id || trip.id} style={styles.tripCard} padding={14}>
                <View style={styles.tripRow}>
                  <View style={styles.tripLeft}>
                    <View style={styles.tripRoute}>
                      <Text style={styles.tripFrom}>{trip.from}</Text>
                      <Ionicons name="arrow-forward" size={14} color={Colors.primary} style={{ marginHorizontal: 6 }} />
                      <Text style={styles.tripTo}>{trip.to}</Text>
                    </View>
                    <Text style={styles.tripDate}>{trip.date} · {trip.duration}</Text>
                    <Text style={styles.tripMeta}>📍 {trip.distance} km · {trip.weather}</Text>
                  </View>
                  <View style={styles.tripRight}>
                    {trip.score != null && (
                      <View style={[styles.tripScore, { borderColor: trip.score >= 85 ? Colors.success : Colors.primary }]}>
                        <Text style={[styles.tripScoreVal, { color: trip.score >= 85 ? Colors.success : Colors.primary }]}>
                          {trip.score}
                        </Text>
                      </View>
                    )}
                    {trip.fuelCost != null && (
                      <Text style={styles.tripCost}>₹{trip.fuelCost?.toLocaleString()}</Text>
                    )}
                  </View>
                </View>
              </GlassCard>
            ))
          )}
        </View>

        {/* ── Upcoming Maintenance ── */}
        <View style={[styles.section, { marginBottom: 100 }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Upcoming Maintenance</Text>
            <TouchableOpacity onPress={() => navigation.navigate('Maintenance')}>
              <Text style={styles.seeAll}>See All →</Text>
            </TouchableOpacity>
          </View>

          {maintenance.length === 0 ? (
            <GlassCard style={styles.emptyCard}>
              <Text style={styles.emptyIcon}>✅</Text>
              <Text style={styles.emptyTitle}>All Clear!</Text>
              <Text style={styles.emptySubtitle}>No maintenance tasks scheduled</Text>
            </GlassCard>
          ) : (
            maintenance.slice(0, 2).map((item) => (
              <GlassCard key={item._id || item.id} style={styles.maintCard} padding={14}>
                <View style={styles.maintRow}>
                  <Text style={styles.maintIcon}>{item.icon || '🔧'}</Text>
                  <View style={styles.maintInfo}>
                    <Text style={styles.maintType}>{item.type}</Text>
                    <Text style={styles.maintVehicle}>{item.vehicle}</Text>
                    <Text style={styles.maintDate}>📅 {item.dueDate}</Text>
                  </View>
                  <View>
                    <View style={[
                      styles.priorityBadge,
                      { backgroundColor: item.priority === 'High' ? Colors.danger + '22' : Colors.warning + '22' }
                    ]}>
                      <Text style={[styles.priorityText, { color: item.priority === 'High' ? Colors.danger : Colors.warning }]}>
                        {item.priority || 'Medium'}
                      </Text>
                    </View>
                    <Text style={styles.maintCost}>₹{item.estimatedCost?.toLocaleString()}</Text>
                  </View>
                </View>
              </GlassCard>
            ))
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  scroll: { paddingBottom: 40 },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 24 },
  headerTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 20 },
  greeting: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 2, fontWeight: '500' },
  userName: { fontSize: 24, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -0.5 },
  locationRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  location: { ...Typography.tiny, color: Colors.secondary, fontWeight: '600', flex: 1 },
  notifBtn: { width: 44, height: 44, borderRadius: Radius.md, backgroundColor: Colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: Colors.glassBorder },
  notifDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: Colors.danger, position: 'absolute', top: 10, right: 10 },
  // Location banner (replaces static weather)
  locationBanner: { borderRadius: Radius.xl, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: 'rgba(0, 242, 254, 0.2)' },
  bannerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  bannerIcon: { fontSize: 34 },
  bannerTitle: { ...Typography.tiny, color: Colors.textMuted, fontWeight: '600', marginBottom: 2 },
  bannerValue: { fontSize: 15, fontWeight: '700', color: Colors.textPrimary, marginBottom: 2, maxWidth: 160 },
  bannerSub: { ...Typography.tiny, color: Colors.secondary, fontWeight: '600' },
  bannerRight: { flexDirection: 'row', gap: 14 },
  bannerStat: { alignItems: 'center' },
  bannerStatIcon: { fontSize: 16 },
  bannerStatVal: { ...Typography.bodyBold, color: Colors.textPrimary, marginTop: 2 },
  bannerStatLbl: { ...Typography.tiny, color: Colors.textMuted },
  // Section
  section: { paddingHorizontal: 20, marginTop: 24 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 },
  sectionTitle: { ...Typography.h3, color: Colors.textPrimary, fontWeight: '700', letterSpacing: -0.3 },
  seeAll: { ...Typography.captionBold, color: Colors.primary },
  // Vehicle card
  vehicleCard: { padding: 18 },
  vcHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  vcInfo: { flex: 1, marginRight: 16 },
  vcName: { ...Typography.h2, color: Colors.textPrimary, fontWeight: '700' },
  vcSub: { ...Typography.caption, color: Colors.textSecondary, marginTop: 2 },
  statusPill: { flexDirection: 'row', alignItems: 'center', marginTop: 8, paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1, alignSelf: 'flex-start' },
  statusText: { ...Typography.tiny, fontWeight: '700' },
  healthBars: { flexDirection: 'row', gap: 16 },
  healthCol: { flex: 1 },
  // Readiness
  readinessCard: { borderRadius: Radius.xl, padding: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderColor: 'rgba(0, 255, 135, 0.2)' },
  readinessLeft: { flex: 1, marginRight: 12 },
  readinessTitle: { ...Typography.h4, color: Colors.textPrimary, fontWeight: '700', marginBottom: 4 },
  readinessSubtitle: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 8 },
  readinessBadge: { flexDirection: 'row', alignItems: 'center', marginBottom: 8 },
  readinessBadgeText: { ...Typography.tiny, fontWeight: '700' },
  readinessStats: { flexDirection: 'row', gap: 10, flexWrap: 'wrap' },
  readinessStat: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '600' },
  // Quick Actions
  actionsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  actionBtn: { width: (width - 60) / 3 },
  actionGradient: { borderRadius: Radius.xl, padding: 16, alignItems: 'center', borderWidth: 1 },
  actionIcon: { fontSize: 26, marginBottom: 6 },
  actionLabel: { ...Typography.tiny, color: Colors.textSecondary, fontWeight: '700', textAlign: 'center' },
  // Health cards
  cardsScroll: { marginBottom: 4 },
  dashCard: { width: 110, borderRadius: Radius.xl, marginRight: 10, borderWidth: 1, overflow: 'hidden' },
  dashCardGrad: { padding: 16, alignItems: 'center' },
  dashCardIcon: { fontSize: 24, marginBottom: 6 },
  dashCardValue: { fontSize: 18, fontWeight: '800' },
  dashCardLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  // Trips
  tripCard: { marginBottom: 12 },
  tripRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  tripLeft: { flex: 1 },
  tripRoute: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  tripFrom: { ...Typography.bodyBold, color: Colors.textPrimary, fontWeight: '700' },
  tripTo: { ...Typography.bodyBold, color: Colors.textPrimary, fontWeight: '700' },
  tripDate: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 2 },
  tripMeta: { ...Typography.tiny, color: Colors.textMuted },
  tripRight: { alignItems: 'center', gap: 6 },
  tripScore: { width: 44, height: 44, borderRadius: 22, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  tripScoreVal: { fontSize: 14, fontWeight: '800' },
  tripCost: { ...Typography.tiny, color: Colors.primary, fontWeight: '700' },
  // Maintenance
  maintCard: { marginBottom: 12 },
  maintRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  maintIcon: { fontSize: 28 },
  maintInfo: { flex: 1 },
  maintType: { ...Typography.bodyBold, color: Colors.textPrimary, fontWeight: '700' },
  maintVehicle: { ...Typography.caption, color: Colors.textSecondary },
  maintDate: { ...Typography.tiny, color: Colors.textMuted, marginTop: 2 },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: Radius.full, marginBottom: 4 },
  priorityText: { ...Typography.tiny, fontWeight: '700' },
  maintCost: { ...Typography.tiny, color: Colors.textMuted, textAlign: 'right' },
  // Empty states
  emptyCard: { padding: 28, alignItems: 'center' },
  emptyIcon: { fontSize: 40, marginBottom: 10 },
  emptyTitle: { ...Typography.h4, color: Colors.textPrimary, fontWeight: '700', marginBottom: 6 },
  emptySubtitle: { ...Typography.caption, color: Colors.textSecondary, textAlign: 'center', marginBottom: 14 },
  emptyBtn: { backgroundColor: Colors.primary + '22', borderWidth: 1, borderColor: Colors.primary + '55', borderRadius: Radius.lg, paddingHorizontal: 18, paddingVertical: 10 },
  emptyBtnText: { ...Typography.captionBold, color: Colors.primary },
});