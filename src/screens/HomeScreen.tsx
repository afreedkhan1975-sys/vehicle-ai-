import React, { useState, useCallback, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  StatusBar, ActivityIndicator, RefreshControl, Image, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import CircularProgress from '../components/CircularProgress';
import HealthBar from '../components/HealthBar';
import InteractiveCarMesh, { MeshSystemNode } from '../components/InteractiveCarMesh';
import LiveTelemetryStrip from '../components/LiveTelemetryStrip';
import RemoteCommandConsole from '../components/RemoteCommandConsole';
import CommandPaletteModal from '../components/CommandPaletteModal';
import { useCockpitLayout } from '../components/CockpitShell';
import { apiService } from '../services/api';
import { useAuth } from '../context/AuthContext';
import { useSafeTop } from '../utils/layout';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

const QUICK_ACTIONS: Array<{ icon: IconName; label: string; sub: string; color: string; screen: string }> = [
  { icon: 'sparkles-outline', label: 'AI Planner', sub: 'Route & EV stops', color: '#38BDF8', screen: 'TripPlanner' },
  { icon: 'videocam-outline', label: 'AI Scan', sub: 'Acoustic / Vision', color: '#F87171', screen: 'Scan' },
  { icon: 'flash-outline', label: 'EV Stations', sub: 'Live plug radar', color: '#10B981', screen: 'StationFinder' },
  { icon: 'document-lock-outline', label: 'Doc Locker', sub: 'Encrypted vault', color: '#818CF8', screen: 'DocumentLocker' },
  { icon: 'car-sport-outline', label: 'My Garage', sub: 'Fleet roster', color: '#38BDF8', screen: 'Garage' },
  { icon: 'construct-outline', label: 'Maintenance', sub: 'Service log', color: '#A78BFA', screen: 'Maintenance' },
  { icon: 'speedometer-outline', label: 'Fuel Cost', sub: 'Trip estimator', color: '#FBBF24', screen: 'FuelCost' },
  { icon: 'chatbubbles-outline', label: 'AI Assistant', sub: 'Neural copilot', color: '#22D3EE', screen: 'AIChat' },
  { icon: 'hardware-chip-outline', label: 'Digital Twin', sub: 'Bluetooth OBD', color: '#34D399', screen: 'DigitalTwin' },
  { icon: 'partly-sunny-outline', label: 'Weather', sub: 'Drive conditions', color: '#60A5FA', screen: 'Weather' },
  { icon: 'time-outline', label: 'Scan History', sub: 'Saved reports', color: '#94A3B8', screen: 'History' },
];

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return 'Good Morning';
  if (h < 17) return 'Good Afternoon';
  if (h < 20) return 'Good Evening';
  return 'Good Night';
}

export default function HomeScreen({ navigation }: any) {
  const { user } = useAuth();
  const safeTop = useSafeTop(8);
  const { isWide, containerMaxWidth } = useCockpitLayout();

  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicleIdx, setSelectedVehicleIdx] = useState(0);
  const [trips, setTrips] = useState<any[]>([]);
  const [maintenance, setMaintenance] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);

  useEffect(() => {
    if (Platform.OS !== 'web' || typeof window === 'undefined') return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const loadData = useCallback(async (isRefresh = false) => {
    if (isRefresh) setRefreshing(true);
    else setLoading(true);
    try {
      const [v, t, m] = await Promise.all([
        apiService.getVehicles(),
        apiService.getTrips(),
        apiService.getMaintenance(),
      ]);
      setVehicles(v || []);
      setTrips(t || []);
      setMaintenance(m || []);
    } catch (err) {
      console.error('Dashboard fetch error:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadData();
    }, [loadData])
  );

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={{ color: '#94A3B8', marginTop: 12, fontSize: 13, fontWeight: '600' }}>
          Initializing cockpit telemetry…
        </Text>
      </View>
    );
  }

  const safeIdx = selectedVehicleIdx < vehicles.length ? selectedVehicleIdx : 0;
  const vehicle = vehicles[safeIdx] ?? null;

  const healthCards: Array<{ icon: IconName; label: string; value: string; color: string }> = vehicle
    ? [
        { icon: 'battery-charging-outline', label: 'Battery', value: `${vehicle.batteryHealth ?? 0}%`, color: '#818CF8' },
        { icon: 'disc-outline', label: 'Brakes', value: `${vehicle.brakeHealth ?? 0}%`, color: '#10B981' },
        { icon: 'hardware-chip-outline', label: 'Engine', value: `${vehicle.engineHealth ?? 0}%`, color: '#38BDF8' },
        { icon: 'aperture-outline', label: 'Tyres', value: `${vehicle.tyreHealth ?? 0}%`, color: '#A78BFA' },
        { icon: 'shield-checkmark-outline', label: 'Overall', value: `${vehicle.overallHealth ?? 0}%`, color: '#34D399' },
      ]
    : [];

  const readinessScore = vehicle
    ? Math.round(
        ((vehicle.engineHealth ?? 0) +
          (vehicle.batteryHealth ?? 0) +
          (vehicle.brakeHealth ?? 0) +
          (vehicle.tyreHealth ?? 0)) / 4
      )
    : 0;

  const meshNodes: MeshSystemNode[] = vehicle
    ? [
        { id: 'engine', label: vehicle.fuelType === 'Electric' ? 'Dual-Motor Drive' : 'Powertrain / ECU', health: vehicle.engineHealth ?? 92, icon: 'hardware-chip-outline' },
        { id: 'battery', label: 'Battery Pack', health: vehicle.batteryHealth ?? 90, icon: 'battery-charging-outline' },
        { id: 'brakes', label: 'Brake System', health: vehicle.brakeHealth ?? 88, icon: 'disc-outline' },
        { id: 'tyres', label: 'Tyre & TPMS', health: vehicle.tyreHealth ?? 85, icon: 'aperture-outline' },
      ]
    : [];

  const pendingAlertsCount = maintenance.filter((m) => m.priority === 'High' && m.status !== 'Completed').length;

  const renderHeroColumn = () => (
    <View style={isWide ? styles.leftCol : undefined}>
      {/* Hero Cockpit Card */}
      {vehicle ? (
        <GlassCard style={styles.heroCard} borderColor="rgba(56, 189, 248, 0.25)" glowColor="rgba(14, 165, 233, 0.28)">
          <View style={styles.heroHeader}>
            <View style={{ flex: 1 }}>
              <View style={styles.heroBadgeRow}>
                <View style={[styles.statusPulseDot, { backgroundColor: vehicle.status === 'Ready' ? '#10B981' : '#F59E0B' }]} />
                <Text style={styles.heroBadge}>
                  {vehicle.status === 'Ready' ? 'ACTIVE TELEMATICS' : 'SERVICE DUE'}
                </Text>
              </View>
              <Text style={styles.heroTitle}>{vehicle.name || `${vehicle.brand} ${vehicle.model}`}</Text>
              <Text style={styles.heroPlate}>
                {vehicle.plateNumber} · {vehicle.year} {vehicle.fuelType}
              </Text>
            </View>

            <TouchableOpacity
              style={styles.detailLink}
              onPress={() => navigation.navigate('VehicleDetail', { vehicle, id: vehicle._id })}
              activeOpacity={0.8}
            >
              <Text style={styles.detailLinkText}>Details</Text>
              <Ionicons name="chevron-forward" size={14} color="#38BDF8" />
            </TouchableOpacity>
          </View>

          {/* Hero Automotive Render with Dark Telemetry Scrim */}
          <View style={styles.carImgWrap}>
            <Image
              source={require('../../assets/hero_car_light.jpg')}
              style={styles.carImage}
              resizeMode="cover"
            />
            <LinearGradient
              colors={['rgba(5,8,17,0.08)', 'rgba(5,8,17,0.65)', '#070C18']}
              style={styles.carOverlay}
            />
            <View style={styles.hudCornerTopLeft}>
              <Ionicons name="radio-outline" size={12} color="#38BDF8" />
              <Text style={styles.hudCornerText}>TWIN LINKED</Text>
            </View>
            <View style={styles.hudBottomBar}>
              <TouchableOpacity
                style={styles.hudCtaBtn}
                onPress={() => navigation.navigate('DigitalTwin', { vehicle })}
                activeOpacity={0.85}
              >
                <Ionicons name="bluetooth-outline" size={14} color="#FFFFFF" />
                <Text style={styles.hudCtaText}>Live OBD Twin</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.hudGhostBtn}
                onPress={() => navigation.navigate('Scan')}
                activeOpacity={0.85}
              >
                <Ionicons name="scan-outline" size={14} color="#38BDF8" />
                <Text style={styles.hudGhostText}>Run AI Scan</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Primary Telemetry Readout Strip */}
          <View style={styles.metricsRow}>
            <View style={styles.metricCell}>
              <Ionicons name="speedometer-outline" size={16} color="#38BDF8" />
              <Text style={styles.metricVal}>{(vehicle.mileage ?? 0).toLocaleString()} km</Text>
              <Text style={styles.metricLbl}>Total Odometer</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Ionicons name="flash-outline" size={16} color="#818CF8" />
              <Text style={styles.metricVal}>{vehicle.rangeKm ?? 0} km</Text>
              <Text style={styles.metricLbl}>Estimated Range</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricCell}>
              <Ionicons name="shield-checkmark-outline" size={16} color="#10B981" />
              <Text style={styles.metricVal}>{readinessScore}%</Text>
              <Text style={styles.metricLbl}>Health Score</Text>
            </View>
          </View>
        </GlassCard>
      ) : (
        <GlassCard style={styles.emptyCard} padding={24}>
          <Ionicons name="car-sport-outline" size={38} color="#38BDF8" style={{ marginBottom: 10 }} />
          <Text style={styles.emptyTitle}>No Vehicles Connected</Text>
          <Text style={styles.emptySub}>Add your first vehicle to enable digital twin telemetry</Text>
          <TouchableOpacity style={styles.addBtn} onPress={() => navigation.navigate('AddVehicle')}>
            <Text style={styles.addBtnText}>Add Vehicle</Text>
          </TouchableOpacity>
        </GlassCard>
      )}

      {/* Interactive Drive Mode & Power Waveform */}
      {vehicle && (
        <LiveTelemetryStrip
          baseRangeKm={vehicle.rangeKm ?? 420}
          healthScore={readinessScore}
          fuelType={vehicle.fuelType}
        />
      )}

      {/* Interactive Chassis Telemetry Hotspot Blueprint */}
      {vehicle && (
        <GlassCard style={styles.meshCard} padding={16}>
          <InteractiveCarMesh
            vehicleName={vehicle.name || `${vehicle.brand} ${vehicle.model}`}
            fuelType={vehicle.fuelType}
            systems={meshNodes}
            onInspectSystem={() => navigation.navigate('DigitalTwin', { vehicle })}
          />
        </GlassCard>
      )}
    </View>
  );

  const renderRightColumn = () => (
    <View style={isWide ? styles.rightCol : undefined}>
      {/* Digital Twin Health Index Dial */}
      {vehicle && (
        <GlassCard style={styles.readinessCard} borderColor="rgba(16, 185, 129, 0.25)">
          <View style={styles.readinessContent}>
            <CircularProgress
              size={98}
              strokeWidth={9}
              value={readinessScore}
              color={readinessScore >= 80 ? '#10B981' : readinessScore >= 60 ? '#F59E0B' : '#EF4444'}
            />
            <View style={{ flex: 1, marginLeft: 16 }}>
              <Text style={styles.readinessLabel}>Digital Twin Health Index</Text>
              <Text style={styles.readinessTitle}>
                {readinessScore >= 80 ? 'Optimal Condition' : readinessScore >= 60 ? 'Fair Condition' : 'Attention Required'}
              </Text>
              <Text style={styles.readinessDesc}>
                Real-time telemetry scan across powertrain, braking, and electric battery systems.
              </Text>
              <TouchableOpacity style={styles.twinLink} onPress={() => navigation.navigate('DigitalTwin', { vehicle })}>
                <Text style={styles.twinLinkText}>View Live Digital Twin</Text>
                <Ionicons name="arrow-forward" size={13} color="#38BDF8" />
              </TouchableOpacity>
            </View>
          </View>
        </GlassCard>
      )}

      {/* System Health Breakdown */}
      {healthCards.length > 0 && (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>System Health Breakdown</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.healthScroll}>
            {healthCards.map((card, idx) => (
              <GlassCard key={idx} style={styles.healthCard} padding={12}>
                <View style={styles.healthCardTop}>
                  <View style={[styles.healthMiniIcon, { backgroundColor: `${card.color}1C` }]}>
                    <Ionicons name={card.icon} size={16} color={card.color} />
                  </View>
                  <Text style={[styles.healthVal, { color: card.color }]}>{card.value}</Text>
                </View>
                <Text style={styles.healthLbl}>{card.label}</Text>
                <HealthBar value={parseInt(card.value, 10)} color={card.color} height={4} />
              </GlassCard>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Fleet Operations Interactive Grid */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Fleet Operations</Text>
          <Text style={styles.moduleCountPill}>{QUICK_ACTIONS.length} modules</Text>
        </View>
        <View style={styles.quickGrid}>
          {QUICK_ACTIONS.map((action, idx) => (
            <TouchableOpacity
              key={idx}
              style={styles.quickItem}
              onPress={() => navigation.navigate(action.screen)}
              activeOpacity={0.78}
            >
              <View style={[styles.quickIconWrap, { backgroundColor: `${action.color}18`, borderColor: `${action.color}38` }]}>
                <Ionicons name={action.icon} size={21} color={action.color} />
              </View>
              <Text style={styles.quickLabel} numberOfLines={1}>{action.label}</Text>
              <Text style={styles.quickSub} numberOfLines={1}>{action.sub}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Remote Vehicle Command Console */}
      {vehicle && (
        <RemoteCommandConsole
          vehicleName={vehicle.name || `${vehicle.brand} ${vehicle.model}`}
          fuelType={vehicle.fuelType}
        />
      )}

      {/* Recent Trips & Routes */}
      <View style={styles.section}>
        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Trips & Routes</Text>
          <TouchableOpacity onPress={() => navigation.navigate('Trips')}>
            <Text style={styles.seeAll}>See All</Text>
          </TouchableOpacity>
        </View>

        {trips.length > 0 ? (
          trips.slice(0, 2).map((item, idx) => (
            <GlassCard key={idx} style={styles.tripCard} padding={13}>
              <View style={styles.tripLeft}>
                <View style={styles.tripIconWrap}>
                  <Ionicons name="navigate-outline" size={18} color="#38BDF8" />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.tripRoute}>{item.from} → {item.to}</Text>
                  <Text style={styles.tripSub}>
                    {typeof item.distance === 'number'
                      ? `${item.distance} km`
                      : item.distance
                      ? String(item.distance).endsWith('km')
                        ? item.distance
                        : `${item.distance} km`
                      : '—'}{' '}
                    · {item.duration || '—'} · {item.date || ''}
                  </Text>
                </View>
              </View>
              <View style={styles.tripRight}>
                <View style={styles.tripScoreBadge}>
                  <Text style={styles.tripScore}>{item.score || 90} pts</Text>
                </View>
                <Text style={styles.tripCost}>
                  {typeof item.fuelCost === 'number'
                    ? `₹${item.fuelCost.toLocaleString()}`
                    : item.cost || (item.fuelCost ? `₹${item.fuelCost}` : '')}
                </Text>
              </View>
            </GlassCard>
          ))
        ) : (
          <GlassCard style={styles.emptyTripCard}>
            <Text style={styles.emptySub}>No recent trips recorded.</Text>
          </GlassCard>
        )}
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />
      <View pointerEvents="none" style={styles.ambientTop} />
      <View pointerEvents="none" style={styles.ambientBottom} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={[styles.scroll, { paddingTop: safeTop, maxWidth: containerMaxWidth }]}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadData(true)}
            tintColor="#38BDF8"
            colors={['#38BDF8']}
          />
        }
      >
        {/* Top Command Header */}
        <View style={styles.header}>
          <View style={styles.headerTop}>
            <View style={{ flex: 1 }}>
              <View style={styles.telemetryStatusLine}>
                <View style={styles.onlineDot} />
                <Text style={styles.greeting}>{getGreeting()} · COCKPIT ONLINE</Text>
              </View>
              <Text style={styles.userName}>{user?.name || 'User'}</Text>
            </View>

            <View style={styles.headerActions}>
              {vehicles.length > 0 && (
                <View style={styles.fleetChip}>
                  <Ionicons name="car-sport" size={13} color="#38BDF8" />
                  <Text style={styles.fleetChipText}>{vehicles.length} Active</Text>
                </View>
              )}
              <TouchableOpacity
                onPress={() => navigation.navigate('Notifications')}
                style={styles.notifBtn}
                accessibilityLabel="Notifications"
                activeOpacity={0.8}
              >
                <Ionicons name="notifications-outline" size={20} color="#F8FAFC" />
                {pendingAlertsCount > 0 && <View style={styles.notifDot} />}
              </TouchableOpacity>
            </View>
          </View>

          {/* Spotlight Command Search Trigger */}
          <TouchableOpacity
            style={styles.cmdBar}
            onPress={() => setCmdOpen(true)}
            activeOpacity={0.82}
          >
            <Ionicons name="search" size={16} color="#38BDF8" />
            <Text style={styles.cmdBarPlaceholder}>
              Search vehicles, EV radar, AI diagnostics, commands…
            </Text>
            <View style={styles.cmdKBadge}>
              <Text style={styles.cmdKText}>⌘K</Text>
            </View>
          </TouchableOpacity>

          {/* Interactive Active Vehicle Selector Carousel */}
          {vehicles.length > 0 && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.switcherScroll}>
              {vehicles.map((v, idx) => {
                const active = idx === safeIdx;
                return (
                  <TouchableOpacity
                    key={v._id || v.id || idx}
                    onPress={() => setSelectedVehicleIdx(idx)}
                    style={[styles.switchPill, active && styles.switchPillActive]}
                    activeOpacity={0.85}
                  >
                    <View style={[styles.switchDot, { backgroundColor: active ? '#38BDF8' : '#64748B' }]} />
                    <Text style={[styles.switchText, active && styles.switchTextActive]}>
                      {v.name || `${v.brand} ${v.model}`}
                    </Text>
                    <Text style={styles.switchScore}>{v.overallHealth ?? 90}%</Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          )}
        </View>

        {/* Responsive Cockpit Layout */}
        {isWide ? (
          <View style={styles.wideGrid}>
            {renderHeroColumn()}
            {renderRightColumn()}
          </View>
        ) : (
          <>
            {renderHeroColumn()}
            {renderRightColumn()}
          </>
        )}
      </ScrollView>

      <CommandPaletteModal
        visible={cmdOpen}
        onClose={() => setCmdOpen(false)}
        navigation={navigation}
        vehicles={vehicles}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  ambientTop: {
    position: 'absolute',
    width: 440,
    height: 440,
    borderRadius: 220,
    backgroundColor: 'rgba(14, 165, 233, 0.1)',
    top: -170,
    right: -130,
  },
  ambientBottom: {
    position: 'absolute',
    width: 360,
    height: 360,
    borderRadius: 180,
    backgroundColor: 'rgba(99, 102, 241, 0.08)',
    bottom: -110,
    left: -120,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingBottom: 34,
    alignSelf: 'center',
    width: '100%',
  },
  header: {
    marginBottom: 16,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  telemetryStatusLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  onlineDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  greeting: {
    fontSize: 11,
    fontWeight: '800',
    color: '#38BDF8',
    textTransform: 'uppercase',
    letterSpacing: 1.1,
  },
  userName: {
    fontSize: 26,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: -0.6,
    marginTop: 2,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  fleetChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  fleetChipText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
  notifBtn: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.22)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifDot: {
    position: 'absolute',
    top: 9,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#EF4444',
  },
  cmdBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.24)',
    borderRadius: 14,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 11,
  },
  cmdBarPlaceholder: {
    flex: 1,
    fontSize: 12.5,
    color: '#94A3B8',
    fontWeight: '500',
  },
  cmdKBadge: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  cmdKText: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#38BDF8',
  },
  switcherScroll: {
    gap: 8,
    paddingVertical: 2,
  },
  switchPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#0B1221',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  switchPillActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderColor: '#38BDF8',
  },
  switchDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  switchText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  switchTextActive: {
    color: '#F8FAFC',
  },
  switchScore: {
    fontSize: 11,
    fontWeight: '800',
    color: '#10B981',
  },
  wideGrid: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 18,
  },
  leftCol: {
    flex: 1.05,
  },
  rightCol: {
    flex: 0.95,
  },
  heroCard: {
    marginBottom: 16,
  },
  heroHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  heroBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 3,
  },
  statusPulseDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  heroBadge: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
    letterSpacing: 1,
  },
  heroTitle: {
    fontSize: 21,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: -0.4,
  },
  heroPlate: {
    fontSize: 12,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2,
  },
  detailLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
  },
  detailLinkText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  carImgWrap: {
    width: '100%',
    height: 175,
    borderRadius: 16,
    overflow: 'hidden',
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 14,
    position: 'relative',
  },
  carImage: {
    width: '100%',
    height: '100%',
    opacity: 0.88,
  },
  carOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  hudCornerTopLeft: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(5, 8, 17, 0.78)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  hudCornerText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#38BDF8',
    letterSpacing: 0.8,
  },
  hudBottomBar: {
    position: 'absolute',
    bottom: 10,
    left: 10,
    right: 10,
    flexDirection: 'row',
    gap: 8,
  },
  hudCtaBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0284C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  hudCtaText: {
    fontSize: 11.5,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  hudGhostBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(5, 8, 17, 0.82)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.4)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  hudGhostText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#38BDF8',
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(5, 8, 17, 0.65)',
    borderRadius: 14,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.12)',
  },
  metricCell: {
    flex: 1,
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 4,
  },
  metricLbl: {
    fontSize: 10.5,
    color: '#94A3B8',
    fontWeight: '600',
    marginTop: 2,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  meshCard: {
    marginBottom: 16,
  },
  emptyCard: {
    alignItems: 'center',
    marginBottom: 16,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  emptySub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
    marginBottom: 14,
  },
  addBtn: {
    backgroundColor: '#0EA5E9',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 12,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  readinessCard: {
    marginBottom: 16,
  },
  readinessContent: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  readinessLabel: {
    fontSize: 10.5,
    fontWeight: '800',
    color: '#38BDF8',
    textTransform: 'uppercase',
    letterSpacing: 0.9,
  },
  readinessTitle: {
    fontSize: 19,
    fontWeight: '900',
    color: '#F8FAFC',
    marginTop: 3,
  },
  readinessDesc: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 17,
    marginTop: 4,
  },
  twinLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginTop: 10,
  },
  twinLinkText: {
    fontSize: 12.5,
    fontWeight: '800',
    color: '#38BDF8',
  },
  section: {
    marginBottom: 16,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 10,
    letterSpacing: -0.2,
  },
  moduleCountPill: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 999,
    marginBottom: 10,
  },
  seeAll: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#38BDF8',
    marginBottom: 10,
  },
  healthScroll: {
    gap: 10,
    paddingRight: 8,
  },
  healthCard: {
    width: 126,
  },
  healthCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  healthMiniIcon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  healthVal: {
    fontSize: 16,
    fontWeight: '900',
  },
  healthLbl: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  quickGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  quickItem: {
    width: '31%',
    minWidth: 96,
    backgroundColor: '#0D1526',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.15)',
    paddingVertical: 12,
    paddingHorizontal: 8,
    alignItems: 'center',
  },
  quickIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 7,
  },
  quickLabel: {
    fontSize: 12,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
  },
  quickSub: {
    fontSize: 10,
    color: '#64748B',
    fontWeight: '600',
    marginTop: 2,
    textAlign: 'center',
  },
  tripCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  tripLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    flex: 1,
  },
  tripIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.28)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripRoute: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  tripSub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  tripRight: {
    alignItems: 'flex-end',
    marginLeft: 8,
  },
  tripScoreBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.32)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  tripScore: {
    fontSize: 11,
    fontWeight: '800',
    color: '#34D399',
  },
  tripCost: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#CBD5E1',
    marginTop: 4,
  },
  emptyTripCard: {
    alignItems: 'center',
  },
});
