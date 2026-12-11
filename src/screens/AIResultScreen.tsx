import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Animated, Dimensions, ActivityIndicator, Alert, Platform, Linking } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import CircularProgress from '../components/CircularProgress';
import GlassCard from '../components/GlassCard';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function AIResultScreen({ navigation, route }: any) {
  const safeTop = useSafeTop(8);
  const result = route?.params?.result;
  const date = route?.params?.date || '';
  const time = route?.params?.time || '';

  const [saving, setSaving] = useState(false);
  const [selectedRouteIdx, setSelectedRouteIdx] = useState(0);

  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }).start();
  }, []);

  if (!result) {
    return (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={{ color: '#64748B', marginTop: 12, fontSize: 13 }}>
          Loading analysis results…
        </Text>
      </View>
    );
  }

  const dist = typeof result.distanceKm === 'number' && result.distanceKm > 0 ? result.distanceKm : 180;
  const rawFuelNum = typeof result.fuelCost === 'number' ? result.fuelCost : parseInt(String(result.fuelCost || '2500').replace(/[^0-9]/g, '')) || 2500;
  const rawTollNum = typeof result.tollEstimate === 'number' ? result.tollEstimate : parseInt(String(result.tollEstimate || '350').replace(/[^0-9]/g, '')) || 350;

  const fuelCostStr = typeof result.fuelCost === 'string' && result.fuelCost.startsWith('₹') ? result.fuelCost : `₹${rawFuelNum.toLocaleString()}`;
  const tollStr = typeof result.tollEstimate === 'string' && result.tollEstimate.startsWith('₹') ? result.tollEstimate : `₹${rawTollNum.toLocaleString()}`;

  const defaultRoutes = [
    {
      id: 'route_best',
      name: `${result.from || 'Origin'}–${result.to || 'Destination'} Expressway (Fastest Route)`,
      tag: 'RECOMMENDED BEST ROUTE',
      isBest: true,
      type: 'Fastest & Safest',
      distanceKm: dist,
      durationStr: result.durationStr || '2h 45m',
      fuelCost: fuelCostStr,
      tollCost: tollStr,
      roadQuality: '98% Smooth Asphalt',
      trafficLevel: 'Light to Moderate',
      safetyScore: 96,
      description: 'Multi-lane access-controlled highway. Optimal pavement index, 24/7 emergency assistance & frequent refuel stations.',
      waypoints: [
        { title: `${result.from || 'Origin'} Departure Hub`, desc: 'Departure point & initial vehicle scan', time: '0 min', km: 0, icon: 'location-outline' },
        { title: 'Highway Energy Plaza', desc: 'Fast EV charging / High-speed fuel pumps', time: '1h 15m', km: Math.round(dist * 0.38), icon: 'color-fill-outline' },
        { title: 'AeroTwin Highway Rest Zone', desc: 'Driver fatigue rest stop & refreshments', time: '2h 00m', km: Math.round(dist * 0.72), icon: 'cafe-outline' },
        { title: `${result.to || 'Destination'} Arrival Terminal`, desc: 'Destination arrival', time: result.durationStr || '2h 45m', km: dist, icon: 'flag-outline' },
      ],
    },
    {
      id: 'route_eco',
      name: `${result.from || 'Origin'}–${result.to || 'Destination'} Eco Corridor`,
      tag: 'ECO FUEL SAVER',
      isBest: false,
      type: 'Lowest Fuel Burn',
      distanceKm: Math.round(dist * 0.96),
      durationStr: result.durationStr ? `${result.durationStr} (+15m)` : '3h 05m',
      fuelCost: `₹${Math.round(rawFuelNum * 0.88).toLocaleString()}`,
      tollCost: `₹${Math.round(rawTollNum * 0.5).toLocaleString()}`,
      roadQuality: '89% Standard Road',
      trafficLevel: 'Moderate',
      safetyScore: 91,
      description: 'Consistent 70-80 km/h cruising speed limit zone reduces aerodynamic drag and saves up to 12% fuel.',
      waypoints: [
        { title: `${result.from || 'Origin'} Departure`, desc: 'City exit via Ring Road', time: '0 min', km: 0, icon: 'location-outline' },
        { title: 'Eco Corridor Checkpoint', desc: 'Cruising speed enforcement zone', time: '1h 30m', km: Math.round(dist * 0.5), icon: 'speedometer-outline' },
        { title: `${result.to || 'Destination'} Arrival`, desc: 'Destination arrival', time: '3h 05m', km: Math.round(dist * 0.96), icon: 'flag-outline' },
      ],
    },
    {
      id: 'route_tollfree',
      name: `${result.from || 'Origin'}–${result.to || 'Destination'} Scenic Bypass`,
      tag: 'TOLL-FREE ROUTE',
      isBest: false,
      type: 'Zero Tolls',
      distanceKm: Math.round(dist * 1.12),
      durationStr: result.durationStr ? `${result.durationStr} (+35m)` : '3h 30m',
      fuelCost: `₹${Math.round(rawFuelNum * 1.06).toLocaleString()}`,
      tollCost: '₹0 (Toll Free)',
      roadQuality: '82% Rural & Suburban',
      trafficLevel: 'Variable',
      safetyScore: 85,
      description: 'Bypasses main highway toll plazas completely. Passes through scenic towns and green corridors.',
      waypoints: [
        { title: `${result.from || 'Origin'} Start`, desc: 'Suburban exit', time: '0 min', km: 0, icon: 'location-outline' },
        { title: 'Valley Scenic Overlook', desc: 'Local dining & photo point', time: '1h 50m', km: Math.round(dist * 0.55), icon: 'compass-outline' },
        { title: `${result.to || 'Destination'} Center`, desc: 'Final destination', time: '3h 30m', km: Math.round(dist * 1.12), icon: 'flag-outline' },
      ],
    },
  ];

  const routes = (result.routes && result.routes.length > 0) ? result.routes : defaultRoutes;
  const activeRoute = routes[selectedRouteIdx] || routes[0];

  const handleOpenGoogleMaps = () => {
    const origin = encodeURIComponent(result.from || 'Chennai');
    const destination = encodeURIComponent(result.to || 'Bangalore');
    const mapsUrl = `https://www.google.com/maps/dir/?api=1&origin=${origin}&destination=${destination}&travelmode=driving`;
    
    if (Platform.OS === 'web') {
      window.open(mapsUrl, '_blank');
    } else {
      Linking.canOpenURL(mapsUrl).then((supported) => {
        if (supported) {
          Linking.openURL(mapsUrl);
        } else {
          Alert.alert('Error', 'Unable to open Google Maps.');
        }
      });
    }
  };

  const handleSaveTrip = async () => {
    try {
      setSaving(true);
      const tripData = {
        from: result.from,
        to: result.to,
        distance: activeRoute.distanceKm,
        duration: activeRoute.durationStr,
        score: result.readinessScore || 85,
        cost: activeRoute.fuelCost,
        fuelCost: activeRoute.fuelCost,
        status: 'Planned',
        date: date || new Date().toISOString().split('T')[0],
        time: time || '08:00 AM',
        vehicle: result.vehicleName || 'My Vehicle',
        routeSelected: activeRoute.name,
      };
      await apiService.createTrip(tripData);
      const msg = `Your trip via "${activeRoute.name}" from ${result.from} to ${result.to} (${activeRoute.distanceKm} km) has been saved to your trip itinerary.`;
      if (Platform.OS === 'web') {
        if (window.confirm(`Trip Saved Successfully\n\n${msg}\n\nClick OK to view your Trips.`)) {
          navigation.navigate('Main', { screen: 'Trips' });
        }
      } else {
        Alert.alert(
          'Trip Saved Successfully',
          msg,
          [
            { text: 'View Trips', onPress: () => navigation.navigate('Main', { screen: 'Trips' }) },
            { text: 'OK', style: 'cancel' },
          ]
        );
      }
    } catch (err: any) {
      console.error('Failed to save trip:', err);
      if (Platform.OS === 'web') window.alert('Failed to save trip. Please try again.');
      else Alert.alert('Error', 'Failed to save trip. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const getRiskColor = (r: string) =>
    r === 'Low' ? '#10B981' : r === 'Medium' ? '#F59E0B' : '#EF4444';

  const mapQuery = `${encodeURIComponent(result.from + ' to ' + result.to)}`;
  const mapEmbedUrl = `https://maps.google.com/maps?q=${mapQuery}&output=embed`;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>AI Route & Trip Analysis</Text>
          <Text style={styles.subtitle}>{result.from} → {result.to}</Text>
        </View>
        <TouchableOpacity style={styles.gmapsHeaderBtn} onPress={handleOpenGoogleMaps} activeOpacity={0.8}>
          <Ionicons name="map-outline" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Score & Hero Card */}
        <GlassCard style={styles.heroCard} padding={20}>
          <View style={styles.heroRow}>
            <View style={{ flex: 1 }}>
              <Text style={styles.routeCity}>{result.from} to {result.to}</Text>
              <Text style={styles.routeTime}>{date} {time}</Text>
              <View style={styles.scorePill}>
                <Ionicons name="shield-checkmark-outline" size={14} color="#38BDF8" />
                <Text style={styles.scorePillText}>Readiness Score</Text>
              </View>
            </View>
            <CircularProgress
              value={result.readinessScore || 85}
              size={90}
              strokeWidth={9}
              color="#38BDF8"
            />
          </View>
        </GlassCard>

        {/* ========================================================= */}
        {/* 🌟 BEST ROUTE & GOOGLE MAPS NAVIGATION FEATURE SECTION */}
        {/* ========================================================= */}
        <GlassCard style={styles.bestRouteSectionCard} padding={18}>
          <View style={styles.sectionHeader}>
            <View style={styles.bestRouteHeaderIcon}>
              <Ionicons name="navigate" size={20} color="#38BDF8" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={styles.sectionTitle}>Intelligent Best Route Selector</Text>
              <Text style={styles.sectionSub}>AI multi-factor route evaluation & Google Maps directions</Text>
            </View>
          </View>

          {/* Route Option Selector Tabs */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.routeTabScroll}>
            {routes.map((r: any, idx: number) => {
              const isSelected = selectedRouteIdx === idx;
              return (
                <TouchableOpacity
                  key={r.id || idx}
                  style={[styles.routeTabPill, isSelected && styles.routeTabPillActive]}
                  onPress={() => setSelectedRouteIdx(idx)}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={r.isBest ? "star" : idx === 1 ? "leaf-outline" : "cash-outline"}
                    size={14}
                    color={isSelected ? "#FFFFFF" : r.isBest ? "#0284C7" : "#64748B"}
                  />
                  <Text style={[styles.routeTabText, isSelected && styles.routeTabTextActive]}>
                    {r.isBest ? 'Best Route' : idx === 1 ? 'Eco Saver' : 'Toll Free'}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Active Selected Route Detailed Card */}
          <View style={styles.activeRouteCard}>
            <View style={styles.activeRouteHeaderRow}>
              <Text style={styles.activeRouteName}>{activeRoute.name}</Text>
              <View style={[styles.tagBadge, activeRoute.isBest ? styles.bestBadge : styles.ecoBadge]}>
                <Text style={[styles.tagBadgeText, activeRoute.isBest ? styles.bestBadgeText : styles.ecoBadgeText]}>
                  {activeRoute.tag}
                </Text>
              </View>
            </View>

            <Text style={styles.activeRouteDesc}>{activeRoute.description}</Text>

            {/* Active Route Specs Grid */}
            <View style={styles.routeSpecsGrid}>
              <View style={styles.routeSpecCell}>
                <Ionicons name="navigate-outline" size={16} color="#38BDF8" />
                <View>
                  <Text style={styles.routeSpecVal}>{activeRoute.distanceKm} km</Text>
                  <Text style={styles.routeSpecLbl}>Distance</Text>
                </View>
              </View>

              <View style={styles.routeSpecCell}>
                <Ionicons name="time-outline" size={16} color="#6366F1" />
                <View>
                  <Text style={styles.routeSpecVal}>{activeRoute.durationStr}</Text>
                  <Text style={styles.routeSpecLbl}>Est. Duration</Text>
                </View>
              </View>

              <View style={styles.routeSpecCell}>
                <Ionicons name="cash-outline" size={16} color="#10B981" />
                <View>
                  <Text style={styles.routeSpecVal}>{activeRoute.fuelCost}</Text>
                  <Text style={styles.routeSpecLbl}>Fuel Cost</Text>
                </View>
              </View>

              <View style={styles.routeSpecCell}>
                <Ionicons name="pricetag-outline" size={16} color="#F59E0B" />
                <View>
                  <Text style={styles.routeSpecVal}>{activeRoute.tollCost}</Text>
                  <Text style={styles.routeSpecLbl}>Tolls</Text>
                </View>
              </View>
            </View>

            {/* Route Surface & Safety Bar */}
            <View style={styles.routeQualityRow}>
              <View style={styles.routeQualityItem}>
                <Ionicons name="shield-checkmark-outline" size={15} color="#10B981" />
                <Text style={styles.routeQualityText}>Safety Index: <Text style={{ fontWeight: '800', color: '#10B981' }}>{activeRoute.safetyScore}%</Text></Text>
              </View>
              <View style={styles.routeQualityItem}>
                <Ionicons name="map-outline" size={15} color="#38BDF8" />
                <Text style={styles.routeQualityText}>{activeRoute.roadQuality}</Text>
              </View>
            </View>
          </View>

          {/* 🗺️ Embedded Google Maps View (Web Platform) */}
          {Platform.OS === 'web' ? (
            <View style={styles.webMapContainer}>
              <View style={styles.mapHeaderRow}>
                <Ionicons name="map" size={16} color="#38BDF8" />
                <Text style={styles.mapHeaderTitle}>Live Google Maps Route Preview</Text>
              </View>
              <iframe
                src={mapEmbedUrl}
                style={{
                  width: '100%',
                  height: 220,
                  borderRadius: 12,
                  border: '1px solid #E2E8F0',
                  marginBottom: 12,
                }}
                title="Google Maps Route View"
                loading="lazy"
              />
            </View>
          ) : (
            <View style={styles.webMapContainer}>
              <View style={styles.mapHeaderRow}>
                <Ionicons name="map" size={16} color="#38BDF8" />
                <Text style={styles.mapHeaderTitle}>Route Corridor: {result.from} → {result.to}</Text>
              </View>
            </View>
          )}

          {/* 🗺️ Open Live Turn-by-Turn Directions in Google Maps Action Button */}
          <TouchableOpacity
            style={styles.gmapsActionBtn}
            onPress={handleOpenGoogleMaps}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={['#059669', '#10B981']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.gmapsActionGrad}
            >
              <Ionicons name="location" size={18} color="#FFFFFF" />
              <Text style={styles.gmapsActionBtnText}>Launch Turn-by-Turn Directions in Google Maps</Text>
              <Ionicons name="open-outline" size={16} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>

          {/* Route Step-by-Step Waypoint Itinerary */}
          {activeRoute.waypoints && activeRoute.waypoints.length > 0 && (
            <View style={styles.waypointsWrap}>
              <Text style={styles.waypointsTitle}>Key Waypoints & Pit Stops</Text>
              {activeRoute.waypoints.map((wp: any, i: number) => (
                <View key={i} style={styles.waypointRow}>
                  <View style={styles.waypointTimelineCol}>
                    <View style={styles.waypointDot}>
                      <Ionicons name={wp.icon || "ellipse"} size={12} color="#38BDF8" />
                    </View>
                    {i < activeRoute.waypoints.length - 1 && <View style={styles.waypointLine} />}
                  </View>

                  <View style={styles.waypointContent}>
                    <View style={styles.waypointTitleRow}>
                      <Text style={styles.waypointTitle}>{wp.title}</Text>
                      <Text style={styles.waypointMeta}>{wp.km} km · {wp.time}</Text>
                    </View>
                    <Text style={styles.waypointDesc}>{wp.desc}</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </GlassCard>

        {/* Risk Assessment */}
        <GlassCard style={styles.sectionCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="alert-circle-outline" size={18} color={getRiskColor(result.riskLevel)} />
            <Text style={styles.sectionTitle}>Risk Assessment: {result.riskLevel} Risk</Text>
          </View>

          <View style={styles.riskGrid}>
            <View style={styles.riskCell}>
              <Ionicons name="partly-sunny-outline" size={18} color="#38BDF8" />
              <Text style={styles.riskVal}>{result.weather || 'Clear'}</Text>
              <Text style={styles.riskLbl}>Weather</Text>
            </View>
            <View style={styles.riskCell}>
              <Ionicons name="speedometer-outline" size={18} color="#6366F1" />
              <Text style={styles.riskVal}>{result.traffic || 'Moderate'}</Text>
              <Text style={styles.riskLbl}>Traffic</Text>
            </View>
            <View style={styles.riskCell}>
              <Ionicons name="map-outline" size={18} color="#10B981" />
              <Text style={styles.riskVal}>{result.roadCondition || 'Normal'}</Text>
              <Text style={styles.riskLbl}>Road Quality</Text>
            </View>
          </View>
        </GlassCard>

        {/* Vehicle Diagnostic Health */}
        <GlassCard style={styles.sectionCard} padding={18}>
          <View style={styles.sectionHeader}>
            <Ionicons name="car-sport-outline" size={18} color="#38BDF8" />
            <Text style={styles.sectionTitle}>Vehicle Telemetry Readiness</Text>
          </View>

          <HealthBar label="Engine Health" value={result.vehicleHealth || 95} color="#38BDF8" />
          <HealthBar label="Battery Health" value={result.batteryStatus || 90} color="#6366F1" />
          <HealthBar label="Brake Health" value={result.brakeStatus || 88} color="#10B981" />
        </GlassCard>

        {/* Save Selected Trip CTA */}
        <TouchableOpacity
          style={styles.saveBtnWrap}
          onPress={handleSaveTrip}
          disabled={saving}
          activeOpacity={0.85}
        >
          <LinearGradient colors={['#0284C7', '#2563EB']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.saveBtnGrad}>
            <Ionicons name="bookmark-outline" size={18} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>
              {saving ? 'Saving Trip…' : `Save ${activeRoute.isBest ? 'Best Route' : activeRoute.tag} to Itinerary`}
            </Text>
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
  gmapsHeaderBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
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
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  heroCard: {
    marginBottom: 14,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  routeCity: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  routeTime: {
    fontSize: 12,
    color: '#64748B',
    marginVertical: 4,
  },
  scorePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  scorePillText: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '700',
  },
  bestRouteSectionCard: {
    marginBottom: 14,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  bestRouteHeaderIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  sectionSub: {
    fontSize: 11,
    color: '#64748B',
  },
  routeTabScroll: {
    marginBottom: 14,
  },
  routeTabPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginRight: 8,
  },
  routeTabPillActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  routeTabText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#64748B',
  },
  routeTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  activeRouteCard: {
    backgroundColor: '#050811',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 14,
  },
  activeRouteHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  activeRouteName: {
    fontSize: 15,
    fontWeight: '800',
    color: '#F8FAFC',
    flex: 1,
    marginRight: 8,
  },
  tagBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
    borderWidth: 1,
  },
  tagBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  bestBadge: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  bestBadgeText: {
    color: '#34D399',
    fontSize: 10,
    fontWeight: '800',
  },
  ecoBadge: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  ecoBadgeText: {
    color: '#38BDF8',
    fontSize: 10,
    fontWeight: '800',
  },
  activeRouteDesc: {
    fontSize: 12,
    color: '#94A3B8',
    lineHeight: 18,
    marginBottom: 12,
  },
  routeSpecsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    backgroundColor: '#0D1526',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 10,
  },
  routeSpecCell: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  routeSpecVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  routeSpecLbl: {
    fontSize: 10,
    color: '#64748B',
  },
  routeQualityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 4,
  },
  routeQualityItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  routeQualityText: {
    fontSize: 11,
    color: '#94A3B8',
  },
  webMapContainer: {
    marginBottom: 14,
  },
  mapHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  mapHeaderTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  gmapsActionBtn: {
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: 16,
    shadowColor: '#10B981',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  gmapsActionGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  gmapsActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    textAlign: 'center',
  },
  waypointsWrap: {
    paddingTop: 6,
  },
  waypointsTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  waypointRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  waypointTimelineCol: {
    alignItems: 'center',
    marginRight: 10,
  },
  waypointDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  waypointLine: {
    width: 2,
    height: 32,
    backgroundColor: '#CBD5E1',
  },
  waypointContent: {
    flex: 1,
    paddingBottom: 10,
  },
  waypointTitleRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  waypointTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  waypointMeta: {
    fontSize: 11,
    color: '#38BDF8',
    fontWeight: '600',
  },
  waypointDesc: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  sectionCard: {
    marginBottom: 14,
  },
  riskGrid: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingTop: 4,
  },
  riskCell: {
    alignItems: 'center',
  },
  riskVal: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 4,
  },
  riskLbl: {
    fontSize: 11,
    color: '#64748B',
  },
  saveBtnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    marginTop: 8,
    marginBottom: 20,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  saveBtnGrad: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
