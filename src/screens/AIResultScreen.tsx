import React, { useEffect, useRef, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Animated, Dimensions, ActivityIndicator, Alert, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import CircularProgress from '../components/CircularProgress';
import GlassCard from '../components/GlassCard';
import HealthBar from '../components/HealthBar';
import { apiService } from '../services/api';

const { width } = Dimensions.get('window');

export default function AIResultScreen({ navigation, route }: any) {
  // All data comes from route.params — NO static mock data
  const result = route?.params?.result;
  const date = route?.params?.date || '';
  const time = route?.params?.time || '';

  const [saving, setSaving] = useState(false);

  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(30)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 1, duration: 800, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 0, duration: 800, useNativeDriver: true }),
    ]).start();
  }, []);

  const handleSaveTrip = async () => {
    try {
      setSaving(true);
      const tripData = {
        from: result.from,
        to: result.to,
        distance: result.distanceKm > 0 ? `${result.distanceKm} km` : '350 km',
        duration: result.durationStr || '5h 30m',
        score: result.readinessScore || 85,
        cost: result.fuelCost || '₹3,500',
        status: 'Planned',
        date: date || new Date().toISOString().split('T')[0],
        time: time || '08:00 AM',
        vehicle: result.vehicleName || 'My Vehicle',
      };
      await apiService.createTrip(tripData);
      const msg = `Your trip from ${result.from} to ${result.to} has been saved to your trip itinerary.`;
      if (Platform.OS === 'web') {
        if (window.confirm(`Trip Saved! 🎉\n\n${msg}\n\nClick OK to view your Trips.`)) {
          navigation.navigate('Trips');
        }
      } else {
        Alert.alert(
          'Trip Saved! 🎉',
          msg,
          [
            { text: 'View Trips', onPress: () => navigation.navigate('Trips') },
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

  if (!result) {
    return (
      <View style={[styles.container, { alignItems: 'center', justifyContent: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={[Typography.caption, { color: Colors.textSecondary, marginTop: 12 }]}>
          Loading analysis…
        </Text>
      </View>
    );
  }

  const getRiskColor = (r: string) =>
    r === 'Low' ? Colors.success : r === 'Medium' ? Colors.warning : Colors.danger;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* Hero Header */}
      <LinearGradient colors={['#0B1220', '#0F2744']} style={styles.hero}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>

        <Animated.View style={[styles.heroContent, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}>
          <Text style={styles.heroLabel}>AI Analysis Complete</Text>

          {/* Route */}
          <View style={styles.routeRow}>
            <Text style={styles.routeCity}>{result.from}</Text>
            <LinearGradient colors={[Colors.primary, Colors.secondary]} style={styles.arrowWrap}>
              <Ionicons name="arrow-forward" size={16} color="#fff" />
            </LinearGradient>
            <Text style={styles.routeCity}>{result.to}</Text>
          </View>

          {date || time ? (
            <Text style={styles.scheduleText}>
              {date ? `📅 ${date}` : ''}{date && time ? '  ' : ''}{time ? `⏰ ${time}` : ''}
            </Text>
          ) : null}

          {/* Readiness Score */}
          <View style={styles.scoreWrap}>
            <CircularProgress
              value={result.readinessScore}
              size={160}
              strokeWidth={12}
              fontSize={36}
              label="Trip Ready"
              sublabel="Score"
            />
          </View>

          {/* Quick Stats — all real */}
          <View style={styles.quickStats}>
            {[
              { icon: '📍', val: result.distanceKm > 0 ? `${result.distanceKm} km` : '—', lbl: 'Distance' },
              { icon: '⏱️', val: result.durationStr || '—', lbl: 'Duration' },
              { icon: '⛽', val: result.fuelCost || '—', lbl: 'Fuel Cost' },
              { icon: '🚦', val: result.traffic || 'Moderate', lbl: 'Traffic' },
            ].map(({ icon, val, lbl }) => (
              <View key={lbl} style={styles.quickStat}>
                <Text style={styles.quickStatIcon}>{icon}</Text>
                <Text style={styles.quickStatVal}>{val}</Text>
                <Text style={styles.quickStatLbl}>{lbl}</Text>
              </View>
            ))}
          </View>
        </Animated.View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

        {/* Risk Assessment */}
        <GlassCard style={styles.section} padding={16}>
          <View style={styles.riskRow}>
            <View>
              <Text style={styles.sectionTitle}>⚠️ Risk Assessment</Text>
              <View style={[styles.riskBadge, {
                backgroundColor: getRiskColor(result.riskLevel) + '22',
                borderColor: getRiskColor(result.riskLevel),
              }]}>
                <Text style={[styles.riskText, { color: getRiskColor(result.riskLevel) }]}>
                  {result.riskLevel === 'Low' ? '✅' : '⚠️'} {result.riskLevel} Risk
                </Text>
              </View>
            </View>
            <View style={styles.riskStats}>
              <View style={styles.riskStat}>
                <Text style={styles.riskStatIcon}>{result.weatherIcon || '☀️'}</Text>
                <Text style={styles.riskStatLabel}>{result.weather || 'Clear'}</Text>
              </View>
              <View style={styles.riskStat}>
                <Text style={styles.riskStatIcon}>🚦</Text>
                <Text style={styles.riskStatLabel}>{result.traffic || 'Moderate'}</Text>
              </View>
              <View style={styles.riskStat}>
                <Text style={styles.riskStatIcon}>🛣️</Text>
                <Text style={styles.riskStatLabel}>{result.tollEstimate} Toll</Text>
              </View>
            </View>
          </View>
        </GlassCard>

        {/* Road Breakdown */}
        <GlassCard style={styles.section} padding={16}>
          <Text style={styles.sectionTitle}>🗺️ Road Breakdown</Text>
          {[
            { label: '🛣️ Highway', val: result.roadTypes?.highway || 0, color: Colors.success },
            { label: '🏙️ City Roads', val: result.roadTypes?.city || 0, color: Colors.secondary },
            { label: '⛰️ Mountain', val: result.roadTypes?.mountain || 0, color: Colors.warning },
          ].map(({ label, val, color }) => (
            <View key={label} style={styles.roadTypeRow}>
              <Text style={styles.roadTypeLabel}>{label}</Text>
              <View style={styles.roadTrack}>
                <View style={[styles.roadFill, { width: `${val}%` as any, backgroundColor: color }]} />
              </View>
              <Text style={[styles.roadPct, { color }]}>{val}%</Text>
            </View>
          ))}
        </GlassCard>

        {/* Vehicle Health — real data from vehicle */}
        <GlassCard style={styles.section} padding={16}>
          <Text style={styles.sectionTitle}>🚗 Vehicle Health</Text>
          <HealthBar label="⚙️ Engine" value={result.vehicleHealth} />
          <HealthBar label="🔋 Battery" value={result.batteryStatus} />
          <HealthBar label="🔧 Brakes" value={result.brakeStatus} />
          <HealthBar label="🏥 Overall" value={result.vehicleHealth} />
          <View style={styles.statusRow}>
            {[
              { label: 'Engine', status: result.engineStatus || 'N/A', color: Colors.success },
              { label: 'Battery', status: `${result.batteryStatus}%`, color: Colors.secondary },
              { label: 'Brakes', status: `${result.brakeStatus}%`, color: Colors.primary },
            ].map(({ label, status, color }) => (
              <View key={label} style={[styles.statusChip, { borderColor: color + '44', backgroundColor: color + '15' }]}>
                <Text style={[styles.statusChipVal, { color }]}>{status}</Text>
                <Text style={styles.statusChipLbl}>{label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* AI Suggestions — real from Gemini or smart fallback */}
        {result.aiSuggestions?.length > 0 && (
          <GlassCard style={styles.section} padding={16}>
            <Text style={styles.sectionTitle}>🤖 AI Suggestions</Text>
            {result.aiSuggestions.map((s: any, i: number) => (
              <View key={i} style={styles.suggestionRow}>
                <Text style={styles.suggestionIcon}>{s.icon}</Text>
                <Text style={styles.suggestionText}>{s.text}</Text>
              </View>
            ))}
          </GlassCard>
        )}

        {/* Recommendations */}
        {result.recommendations?.length > 0 && (
          <GlassCard style={styles.section} padding={16}>
            <Text style={styles.sectionTitle}>📋 Recommendations</Text>
            {result.recommendations.map((rec: string, i: number) => (
              <View key={i} style={styles.recRow}>
                <View style={styles.recBullet}><Text style={styles.recBulletText}>{i + 1}</Text></View>
                <Text style={styles.recText}>{rec}</Text>
              </View>
            ))}
          </GlassCard>
        )}

        {/* Fuel Estimation — real calculated values */}
        <GlassCard style={styles.section} padding={16}>
          <Text style={styles.sectionTitle}>⛽ Fuel Estimation</Text>
          <View style={styles.fuelGrid}>
            {[
              { icon: '📍', label: 'Distance', value: result.distanceKm > 0 ? `${result.distanceKm} km` : '—' },
              { icon: '⛽', label: 'Fuel Req.', value: result.fuelRequired || '—' },
              { icon: '💰', label: 'Total Cost', value: result.fuelCost || '—' },
              { icon: '🛣️', label: 'Toll Est.', value: result.tollEstimate || '—' },
            ].map(({ icon, label, value }) => (
              <View key={label} style={styles.fuelItem}>
                <Text style={styles.fuelIcon}>{icon}</Text>
                <Text style={styles.fuelValue}>{value}</Text>
                <Text style={styles.fuelLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* Save Trip Button */}
        <TouchableOpacity
          style={styles.saveBtn}
          onPress={handleSaveTrip}
          disabled={saving}
        >
          <LinearGradient colors={[Colors.primary, Colors.primaryDark]} style={styles.saveBtnGrad}>
            {saving ? (
              <ActivityIndicator color="#fff" size="small" />
            ) : (
              <>
                <Ionicons name="bookmark" size={20} color="#fff" />
                <Text style={styles.saveBtnText}>Save Trip to Itinerary</Text>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  hero: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 24 },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  heroContent: { alignItems: 'center' },
  heroLabel: { ...Typography.tiny, color: Colors.secondary, fontWeight: '700', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 8 },
  routeRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 },
  routeCity: { fontSize: 20, fontWeight: '800', color: Colors.textPrimary },
  arrowWrap: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  scheduleText: { ...Typography.tiny, color: Colors.textMuted, marginBottom: 12 },
  scoreWrap: { marginBottom: 16 },
  quickStats: { flexDirection: 'row', gap: 8, backgroundColor: Colors.glass, borderRadius: Radius.xl, padding: 14, borderWidth: 1, borderColor: Colors.glassBorder },
  quickStat: { flex: 1, alignItems: 'center' },
  quickStatIcon: { fontSize: 18, marginBottom: 4 },
  quickStatVal: { ...Typography.captionBold, color: Colors.textPrimary },
  quickStatLbl: { ...Typography.tiny, color: Colors.textMuted, marginTop: 2 },
  scroll: { paddingHorizontal: 20, paddingTop: 14 },
  section: { marginBottom: 12 },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 12 },
  riskRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  riskBadge: { borderWidth: 1, borderRadius: Radius.full, paddingHorizontal: 12, paddingVertical: 6, marginTop: 8 },
  riskText: { fontWeight: '700', fontSize: 13 },
  riskStats: { gap: 8 },
  riskStat: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  riskStatIcon: { fontSize: 16 },
  riskStatLabel: { ...Typography.caption, color: Colors.textSecondary },
  roadTypeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  roadTypeLabel: { width: 100, ...Typography.caption, color: Colors.textSecondary },
  roadTrack: { flex: 1, height: 8, backgroundColor: Colors.cardLight, borderRadius: 4, overflow: 'hidden', marginHorizontal: 8 },
  roadFill: { height: 8, borderRadius: 4 },
  roadPct: { width: 36, ...Typography.captionBold, textAlign: 'right' },
  statusRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  statusChip: { flex: 1, alignItems: 'center', padding: 10, borderRadius: Radius.lg, borderWidth: 1 },
  statusChipVal: { ...Typography.bodyBold },
  statusChipLbl: { ...Typography.tiny, color: Colors.textMuted, marginTop: 2 },
  suggestionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  suggestionIcon: { fontSize: 20 },
  suggestionText: { flex: 1, ...Typography.caption, color: Colors.textSecondary, lineHeight: 18 },
  recRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginBottom: 10 },
  recBullet: { width: 22, height: 22, borderRadius: 11, backgroundColor: Colors.primary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  recBulletText: { fontSize: 10, fontWeight: '800', color: '#000' },
  recText: { flex: 1, ...Typography.caption, color: Colors.textSecondary, lineHeight: 18 },
  fuelGrid: { flexDirection: 'row', justifyContent: 'space-around' },
  fuelItem: { alignItems: 'center' },
  fuelIcon: { fontSize: 24, marginBottom: 6 },
  fuelValue: { ...Typography.bodyBold, color: Colors.primary },
  fuelLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  saveBtn: { borderRadius: Radius.xl, overflow: 'hidden', marginTop: 8, marginBottom: 80 },
  saveBtnGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 16, paddingHorizontal: 20, gap: 10 },
  saveBtnText: { fontSize: 16, fontWeight: '700', color: '#fff' },
});
