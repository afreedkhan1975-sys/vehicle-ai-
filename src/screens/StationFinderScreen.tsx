import React, { useState, useEffect, useMemo } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, Platform, Linking, ActivityIndicator, Alert, Modal,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Circle, Line, Text as SvgText } from 'react-native-svg';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';
import LocationPickerModal from '../components/LocationPickerModal';
import { ResolvedLocation, resolveCurrentLocation, LocationStatus } from '../utils/locationService';

type StationCategory = 'All' | 'EV_DC' | 'EV_AC' | 'PETROL_DIESEL' | 'CNG';

export default function StationFinderScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [stations, setStations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<StationCategory>('All');
  const [selectedStation, setSelectedStation] = useState<any>(null);
  const [userCoords, setUserCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [locStatus, setLocStatus] = useState<LocationStatus>('unavailable');
  const [locNotice, setLocNotice] = useState<string>('Checking location permissions…');
  const [resolvedLoc, setResolvedLoc] = useState<ResolvedLocation | null>(null);
  const [locModalVisible, setLocModalVisible] = useState(false);
  const [bookingSuccessModal, setBookingSuccessModal] = useState(false);
  const [bookedPlugInfo, setBookedPlugInfo] = useState<any>(null);

  useEffect(() => {
    loadStations();
  }, []);

  const loadStations = async (overrideLoc?: ResolvedLocation) => {
    setLoading(true);
    try {
      const resolved = overrideLoc || (await resolveCurrentLocation());
      setResolvedLoc(resolved);
      setLocStatus(resolved.status);
      setLocNotice(resolved.message);

      if (resolved.coords) {
        setUserCoords(resolved.coords);
        const gpsData = await apiService.getStations({
          lat: resolved.coords.lat,
          lon: resolved.coords.lon,
          radiusKm: 30,
        });
        setStations(gpsData || []);
        return;
      }

      setUserCoords(null);
      setStations([]);
    } catch {
      setStations([]);
    } finally {
      setLoading(false);
    }
  };

  const filteredStations = useMemo(() => {
    return stations.filter((s) => {
      const matchCategory =
        selectedCategory === 'All' ||
        (selectedCategory === 'EV_DC' && s.type === 'EV_DC') ||
        (selectedCategory === 'EV_AC' && s.type === 'EV_AC') ||
        (selectedCategory === 'PETROL_DIESEL' && s.type === 'PETROL_DIESEL') ||
        (selectedCategory === 'CNG' && s.type === 'CNG');

      const q = searchQuery.toLowerCase().trim();
      const matchSearch =
        !q ||
        s.name.toLowerCase().includes(q) ||
        s.brand.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        (s.plugTypes && s.plugTypes.some((p: string) => p.toLowerCase().includes(q)));

      return matchCategory && matchSearch;
    });
  }, [stations, selectedCategory, searchQuery]);

  const handleOpenMaps = (st: any) => {
    const query = encodeURIComponent(`${st.name}, ${st.address}`);
    const webUrl = `https://www.google.com/maps/search/?api=1&query=${query}`;
    const mobileUrl =
      Platform.OS === 'ios'
        ? `maps://?q=${query}&ll=${st.lat},${st.lon}`
        : `geo:${st.lat},${st.lon}?q=${st.lat},${st.lon}(${encodeURIComponent(st.name)})`;

    if (Platform.OS === 'web') {
      window.open(webUrl, '_blank');
    } else {
      Linking.openURL(mobileUrl).catch(() => {
        Linking.openURL(webUrl).catch(() => {
          Alert.alert('Maps Error', 'Could not launch Maps application.');
        });
      });
    }
  };

  const handleReserveSlot = async (st: any) => {
    try {
      const booking = await apiService.reserveStation(st.id);
      setStations((prev) =>
        prev.map((item) =>
          item.id === st.id ? { ...item, availablePlugs: booking.availablePlugs } : item
        )
      );
      setBookedPlugInfo(booking);
      setBookingSuccessModal(true);
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Unable to reserve plug slot right now.';
      if (Platform.OS === 'web') window.alert(msg);
      else Alert.alert('Reservation Unavailable', msg);
    }
  };

  const getCategoryIcon = (type: string): keyof typeof Ionicons.glyphMap => {
    switch (type) {
      case 'EV_DC': return 'flash';
      case 'EV_AC': return 'battery-charging';
      case 'PETROL_DIESEL': return 'color-fill';
      case 'CNG': return 'leaf';
      default: return 'location';
    }
  };

  const getCategoryColor = (type: string) => {
    switch (type) {
      case 'EV_DC': return '#0284C7';
      case 'EV_AC': return '#6366F1';
      case 'PETROL_DIESEL': return '#F59E0B';
      case 'CNG': return '#10B981';
      default: return '#0284C7';
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>EV & Fuel Station Radar</Text>
          <Text style={styles.subtitle}>Real-time chargers, live plug slots & fuel prices</Text>
        </View>
        <TouchableOpacity style={styles.refreshBtn} onPress={() => setLocModalVisible(true)}>
          <Ionicons name="locate" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Search Bar */}
        <View style={styles.searchBar}>
          <Ionicons name="search-outline" size={18} color="#64748B" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search charger, station name, or corridor…"
            placeholderTextColor="#64748B"
            value={searchQuery}
            onChangeText={setSearchQuery}
          />
          {!!searchQuery && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>

        {/* Category Filters */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.categoryScroll} contentContainerStyle={styles.categoryContent}>
          {[
            { id: 'All', label: 'All Stations', icon: 'apps-outline' },
            { id: 'EV_DC', label: '⚡ Fast DC (120kW+)', icon: 'flash' },
            { id: 'EV_AC', label: '🔋 AC Charging', icon: 'battery-charging-outline' },
            { id: 'PETROL_DIESEL', label: '⛽ Petrol / Diesel', icon: 'color-fill-outline' },
            { id: 'CNG', label: '🌱 Green CNG', icon: 'leaf-outline' },
          ].map((cat) => {
            const isSelected = selectedCategory === cat.id;
            return (
              <TouchableOpacity
                key={cat.id}
                style={[styles.categoryPill, isSelected && styles.categoryPillActive]}
                onPress={() => setSelectedCategory(cat.id as StationCategory)}
                activeOpacity={0.8}
              >
                <Text style={[styles.categoryText, isSelected && styles.categoryTextActive]}>
                  {cat.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {/* Map Preview Banner (Web + Mobile) */}
        <GlassCard style={styles.mapBannerCard} padding={14}>
          <View style={styles.mapBannerHeader}>
            <View style={styles.radarPulse}>
              <Ionicons name="locate" size={18} color="#38BDF8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.mapBannerTitle}>
                {resolvedLoc?.label ? `Radar: ${resolvedLoc.label}` : `Live Radar: ${filteredStations.length} Nearby Hubs Active`}
              </Text>
              <Text style={styles.mapBannerSub}>
                {userCoords
                  ? `${resolvedLoc?.source === 'manual' ? 'Pinned City' : resolvedLoc?.lowAccuracy ? 'Coarse Desktop Estimate' : 'GPS Locked'} (${userCoords.lat.toFixed(3)}, ${userCoords.lon.toFixed(3)}) · ${filteredStations.length} hubs`
                  : locNotice}
              </Text>
            </View>
            <TouchableOpacity
              onPress={() => setLocModalVisible(true)}
              style={{
                backgroundColor: locStatus !== 'granted' || resolvedLoc?.lowAccuracy ? 'rgba(245, 158, 11, 0.16)' : 'rgba(14, 165, 233, 0.16)',
                borderColor: locStatus !== 'granted' || resolvedLoc?.lowAccuracy ? 'rgba(245, 158, 11, 0.42)' : 'rgba(56, 189, 248, 0.38)',
                borderWidth: 1,
                borderRadius: 8,
                paddingHorizontal: 9,
                paddingVertical: 5,
              }}
            >
              <Text
                style={{
                  fontSize: 11,
                  fontWeight: '700',
                  color: locStatus !== 'granted' || resolvedLoc?.lowAccuracy ? '#FBBF24' : '#38BDF8',
                }}
              >
                {locStatus !== 'granted' || resolvedLoc?.lowAccuracy ? 'Fix Location' : 'Change City'}
              </Text>
            </TouchableOpacity>
          </View>

          {/* Interactive Proximity Sonar Radar */}
          {filteredStations.length > 0 && (
            <View style={{ alignItems: 'center', marginVertical: 10, backgroundColor: '#050811', borderRadius: 14, borderWidth: 1, borderColor: 'rgba(56, 189, 248, 0.18)', paddingVertical: 8 }}>
              <Svg width={280} height={138} viewBox="0 0 280 138">
                {[26, 48, 66].map((r, i) => (
                  <Circle key={i} cx={140} cy={69} r={r} fill="none" stroke="rgba(56, 189, 248, 0.16)" strokeWidth={1} />
                ))}
                <Line x1={74} y1={69} x2={206} y2={69} stroke="rgba(148,163,184,0.14)" strokeWidth={1} />
                <Line x1={140} y1={3} x2={140} y2={135} stroke="rgba(148,163,184,0.14)" strokeWidth={1} />
                <Circle cx={140} cy={69} r={5} fill="#38BDF8" />
                {filteredStations.slice(0, 8).map((st, idx) => {
                  const angle = (idx / Math.min(8, filteredStations.length)) * 2 * Math.PI + 0.4;
                  const dist = Math.min(28, Math.max(2, Number(st.distanceKm || (idx + 1) * 3)));
                  const radiusPx = 16 + (dist / 30) * 48;
                  const x = 140 + Math.cos(angle) * radiusPx;
                  const y = 69 + Math.sin(angle) * radiusPx;
                  const isSel = selectedStation?.id === st.id;
                  const clr = getCategoryColor(st.type);
                  return (
                    <Circle
                      key={st.id || idx}
                      cx={x}
                      cy={y}
                      r={isSel ? 7 : 5}
                      fill={clr}
                      stroke={isSel ? '#FFFFFF' : '#050811'}
                      strokeWidth={isSel ? 2 : 1}
                      onPress={() => setSelectedStation(st)}
                    />
                  );
                })}
                <SvgText x={144} y={18} fill="#64748B" fontSize="9" fontWeight="bold">30km</SvgText>
                <SvgText x={144} y={40} fill="#64748B" fontSize="9" fontWeight="bold">15km</SvgText>
              </Svg>
              <Text style={{ fontSize: 10.5, color: '#94A3B8', fontWeight: '600', marginTop: 2 }}>
                {selectedStation ? `Selected: ${selectedStation.name} (${selectedStation.distanceKm} km)` : 'Tap any radar blip to focus hub'}
              </Text>
            </View>
          )}

          {Platform.OS === 'web' && (selectedStation?.lat || userCoords?.lat || filteredStations[0]?.lat) ? (
            <iframe
              src={`https://maps.google.com/maps?q=${(selectedStation?.lat || userCoords?.lat || filteredStations[0]?.lat)},${(selectedStation?.lon || userCoords?.lon || filteredStations[0]?.lon)}&z=13&output=embed`}
              style={{
                width: '100%',
                height: 180,
                borderRadius: 12,
                border: '1px solid #E2E8F0',
                marginTop: 8,
              }}
              title="Station Radar Map View"
              loading="lazy"
            />
          ) : (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => {
                const target = selectedStation || filteredStations[0];
                if (target) handleOpenMaps(target);
              }}
              style={{
                marginTop: 10,
                backgroundColor: 'rgba(14, 165, 233, 0.14)',
                borderRadius: 12,
                borderWidth: 1,
                borderColor: 'rgba(56, 189, 248, 0.34)',
                padding: 14,
                flexDirection: 'row',
                alignItems: 'center',
                justifyContent: 'space-between',
              }}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: '#38BDF8' }}>
                  {selectedStation ? selectedStation.name : (filteredStations[0]?.name || 'Nearest Charging Hub')}
                </Text>
                <Text style={{ fontSize: 11, color: '#94A3B8', marginTop: 2 }}>
                  Tap to open live radar pin in native Maps
                </Text>
              </View>
              <Ionicons name="navigate-circle" size={28} color="#38BDF8" />
            </TouchableOpacity>
          )}
        </GlassCard>

        {/* Station Cards List */}
        {loading ? (
          <View style={styles.loadingWrap}>
            <ActivityIndicator size="large" color="#38BDF8" />
            <Text style={styles.loadingText}>Scanning nearby telemetry grid…</Text>
          </View>
        ) : filteredStations.length === 0 ? (
          <GlassCard style={styles.emptyCard} padding={24}>
            <Ionicons name="battery-dead-outline" size={42} color="#94A3B8" />
            <Text style={styles.emptyTitle}>No Stations Found</Text>
            <Text style={styles.emptySub}>Try adjusting your search keywords or category filters.</Text>
          </GlassCard>
        ) : (
          filteredStations.map((st) => {
            const iconName = getCategoryIcon(st.type);
            const color = getCategoryColor(st.type);
            return (
              <TouchableOpacity key={st.id} activeOpacity={0.9} onPress={() => setSelectedStation(st)}>
              <GlassCard style={styles.stationCard} padding={16}>
                
                {/* Station Top Row */}
                <View style={styles.stationHeaderRow}>
                  <View style={[styles.stationIconWrap, { backgroundColor: color + '15' }]}>
                    <Ionicons name={iconName} size={22} color={color} />
                  </View>
                  <View style={{ flex: 1, marginLeft: 12 }}>
                    <Text style={styles.stationName}>{st.name}</Text>
                    <Text style={styles.stationAddress} numberOfLines={1}>{st.address}</Text>
                  </View>
                  <View style={styles.distanceBadge}>
                    <Text style={styles.distanceText}>{st.distanceKm} km</Text>
                  </View>
                </View>

                {/* Specs Pill Grid */}
                <View style={styles.specsRow}>
                  {st.powerKw > 0 && (
                    <View style={[styles.specChip, { backgroundColor: 'rgba(14, 165, 233, 0.14)', borderColor: 'rgba(56, 189, 248, 0.34)' }]}>
                      <Ionicons name="speedometer" size={13} color="#38BDF8" />
                      <Text style={[styles.specChipText, { color: '#38BDF8' }]}>{st.powerKw} kW Fast</Text>
                    </View>
                  )}

                  <View style={[styles.specChip, { backgroundColor: 'rgba(16, 185, 129, 0.14)', borderColor: 'rgba(16, 185, 129, 0.35)' }]}>
                    <Ionicons name="checkmark-circle" size={13} color="#059669" />
                    <Text style={[styles.specChipText, { color: '#34D399' }]}>
                      {st.availablePlugs}/{st.totalPlugs} Available
                    </Text>
                  </View>

                  <View style={[styles.specChip, { backgroundColor: 'rgba(245, 158, 11, 0.14)', borderColor: 'rgba(245, 158, 11, 0.35)' }]}>
                    <Ionicons name="star" size={13} color="#D97706" />
                    <Text style={[styles.specChipText, { color: '#FBBF24' }]}>{st.rating || '4.8'}</Text>
                  </View>
                </View>

                {/* Plugs & Pricing Row */}
                <View style={styles.pricingRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pricingLabel}>Pricing Rate</Text>
                    <Text style={styles.pricingVal}>{st.price}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.pricingLabel}>Plug Types</Text>
                    <Text style={styles.plugsList}>{st.plugTypes?.join(' · ') || 'CCS2'}</Text>
                  </View>
                </View>

                {/* Amenities Badges */}
                {st.amenities && st.amenities.length > 0 && (
                  <View style={styles.amenitiesRow}>
                    {st.amenities.slice(0, 3).map((am: string, i: number) => (
                      <View key={i} style={styles.amenityBadge}>
                        <Text style={styles.amenityText}>{am}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {/* Card Action Buttons */}
                <View style={styles.actionRow}>
                  {st.category === 'Electric' && (
                    <TouchableOpacity
                      style={styles.reserveBtn}
                      onPress={() => handleReserveSlot(st)}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="calendar-outline" size={15} color="#38BDF8" />
                      <Text style={styles.reserveBtnText}>Reserve Plug</Text>
                    </TouchableOpacity>
                  )}

                  <TouchableOpacity
                    style={styles.navBtn}
                    onPress={() => handleOpenMaps(st)}
                    activeOpacity={0.85}
                  >
                    <LinearGradient
                      colors={['#0284C7', '#2563EB']}
                      start={{ x: 0, y: 0 }}
                      end={{ x: 1, y: 0 }}
                      style={styles.navBtnGrad}
                    >
                      <Ionicons name="navigate" size={15} color="#FFFFFF" />
                      <Text style={styles.navBtnText}>Navigate</Text>
                      <Ionicons name="open-outline" size={13} color="#FFFFFF" />
                    </LinearGradient>
                  </TouchableOpacity>
                </View>

              </GlassCard>
              </TouchableOpacity>
            );
          })
        )}

      </ScrollView>

      {/* Reservation Confirmation Modal */}
      <Modal visible={bookingSuccessModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeaderIcon}>
              <Ionicons name="checkmark-done" size={32} color="#10B981" />
            </View>
            <Text style={styles.modalTitle}>Plug Slot Reserved!</Text>
            <Text style={styles.modalDesc}>
              A high-speed charging bay has been held for your vehicle at:
            </Text>
            <Text style={styles.modalStationName}>{bookedPlugInfo?.stationName}</Text>

            <View style={styles.modalCodeCard}>
              <Text style={styles.modalCodeLbl}>EXPRESS ACCESS CODE</Text>
              <Text style={styles.modalCodeVal}>{bookedPlugInfo?.slotCode}</Text>
              <Text style={styles.modalCodeSub}>
                Reserved for {bookedPlugInfo?.holdMinutes} mins · {bookedPlugInfo?.powerKw} kW Peak
              </Text>
            </View>

            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setBookingSuccessModal(false)}
            >
              <LinearGradient colors={['#0284C7', '#2563EB']} style={styles.modalCloseGrad}>
                <Text style={styles.modalCloseText}>Done & Navigate to Hub</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <LocationPickerModal
        visible={locModalVisible}
        currentLocation={resolvedLoc}
        onClose={() => setLocModalVisible(false)}
        onResolved={(loc) => loadStations(loc)}
      />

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
    backgroundColor: '#0B1221',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  refreshBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  title: {
    fontSize: 17,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.2,
  },
  subtitle: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  scroll: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1526',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 14,
    height: 46,
    marginBottom: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: '#F8FAFC',
  },
  categoryScroll: {
    marginBottom: 14,
  },
  categoryContent: {
    gap: 8,
  },
  categoryPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  categoryPillActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  categoryText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#94A3B8',
  },
  categoryTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  mapBannerCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  mapBannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  radarPulse: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  mapBannerTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  mapBannerSub: {
    fontSize: 11,
    color: '#64748B',
  },
  loadingWrap: {
    paddingVertical: 40,
    alignItems: 'center',
  },
  loadingText: {
    marginTop: 10,
    fontSize: 13,
    color: '#64748B',
  },
  emptyCard: {
    alignItems: 'center',
    marginVertical: 20,
  },
  emptyTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 10,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 4,
  },
  stationCard: {
    marginBottom: 14,
    borderRadius: 16,
  },
  stationHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stationIconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stationName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  stationAddress: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  distanceBadge: {
    backgroundColor: '#0B1221',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  distanceText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  specsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 12,
  },
  specChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
    borderWidth: 1,
  },
  specChipText: {
    fontSize: 11,
    fontWeight: '700',
  },
  pricingRow: {
    flexDirection: 'row',
    backgroundColor: '#050811',
    borderRadius: 10,
    padding: 10,
    marginTop: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  pricingLabel: {
    fontSize: 10,
    color: '#64748B',
    textTransform: 'uppercase',
    fontWeight: '600',
  },
  pricingVal: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 2,
  },
  plugsList: {
    fontSize: 11,
    fontWeight: '600',
    color: '#38BDF8',
    marginTop: 2,
  },
  amenitiesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  amenityBadge: {
    backgroundColor: '#0B1221',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  amenityText: {
    fontSize: 10,
    color: '#94A3B8',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 14,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.16)',
  },
  reserveBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  reserveBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  navBtn: {
    flex: 1,
    borderRadius: 10,
    overflow: 'hidden',
  },
  navBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    height: 40,
  },
  navBtnText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.65)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalContent: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    padding: 24,
    width: '100%',
    maxWidth: 420,
    alignItems: 'center',
  },
  modalHeaderIcon: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(16, 185, 129, 0.35)',
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  modalDesc: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginTop: 6,
  },
  modalStationName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#38BDF8',
    textAlign: 'center',
    marginTop: 4,
  },
  modalCodeCard: {
    backgroundColor: '#050811',
    borderRadius: 14,
    padding: 16,
    width: '100%',
    alignItems: 'center',
    marginVertical: 16,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  modalCodeLbl: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.5,
  },
  modalCodeVal: {
    fontSize: 24,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: 2,
    marginVertical: 4,
  },
  modalCodeSub: {
    fontSize: 11,
    color: '#34D399',
    fontWeight: '600',
  },
  modalCloseBtn: {
    width: '100%',
    borderRadius: 12,
    overflow: 'hidden',
  },
  modalCloseGrad: {
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCloseText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
