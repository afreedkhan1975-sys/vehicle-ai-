import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GradientButton from '../components/GradientButton';
import { apiService } from '../services/api';

export default function TripPlannerScreen({ navigation }: any) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]); // today's date
  const [time, setTime] = useState(() => {
    const now = new Date();
    const h = now.getHours();
    const m = now.getMinutes();
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
  });
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [passengers, setPassengers] = useState('1');
  const [luggage, setLuggage] = useState('10');
  const [loading, setLoading] = useState(false);
  const [vehiclesLoading, setVehiclesLoading] = useState(true);
  const [error, setError] = useState('');

  // Load real vehicles from database
  useEffect(() => {
    (async () => {
      try {
        const v = await apiService.getVehicles();
        setVehicles(v);
        if (v.length > 0) setSelectedVehicle(v[0]);
      } catch {
        setError('Could not load vehicles. Make sure backend is running.');
      } finally {
        setVehiclesLoading(false);
      }
    })();
  }, []);

  const handleAnalyze = async () => {
    if (!from.trim() || !to.trim()) {
      setError('Please enter both From and To locations.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const result = await apiService.tripAnalyze(from.trim(), to.trim(), selectedVehicle?._id);
      navigation.navigate('AIResult', { result, date, time, passengers, luggage });
    } catch (err: any) {
      setError(err?.response?.data?.message || 'Analysis failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
          </TouchableOpacity>
          <Text style={styles.title}>Trip Planner</Text>
          <View style={{ width: 38 }} />
        </View>
        <Text style={styles.subtitle}>AI-powered real-time trip readiness analysis</Text>
      </LinearGradient>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Error Banner */}
          {!!error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle-outline" size={16} color="#ef4444" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Route Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🗺️ Route Details</Text>
            <Text style={styles.fieldLabel}>Starting Location</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="radio-button-on" size={16} color={Colors.success} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={from}
                onChangeText={(v) => { setFrom(v); setError(''); }}
                placeholder="e.g. Chennai, Mumbai, Delhi"
                placeholderTextColor={Colors.textMuted}
              />
            </View>

            <View style={styles.routeDivider}>
              <View style={styles.routeLine} />
              <TouchableOpacity onPress={() => { const tmp = from; setFrom(to); setTo(tmp); }}>
                <Ionicons name="swap-vertical" size={18} color={Colors.primary} />
              </TouchableOpacity>
              <View style={styles.routeLine} />
            </View>

            <Text style={styles.fieldLabel}>Destination</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="location" size={16} color={Colors.danger} style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={to}
                onChangeText={(v) => { setTo(v); setError(''); }}
                placeholder="Where are you going?"
                placeholderTextColor={Colors.textMuted}
              />
            </View>
          </View>

          {/* Date & Time */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>📅 Travel Schedule</Text>
            <View style={styles.rowInputs}>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Date</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="calendar-outline" size={16} color={Colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor={Colors.textMuted} />
                </View>
              </View>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Departure Time</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="time-outline" size={16} color={Colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={styles.input} value={time} onChangeText={setTime} placeholder="HH:MM AM/PM" placeholderTextColor={Colors.textMuted} />
                </View>
              </View>
            </View>
          </View>

          {/* Vehicle Selection — Real Data */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>🚗 Select Vehicle</Text>
            {vehiclesLoading ? (
              <ActivityIndicator color={Colors.primary} style={{ padding: 20 }} />
            ) : vehicles.length === 0 ? (
              <View style={styles.noVehicle}>
                <Text style={styles.noVehicleText}>No vehicles found in your garage.</Text>
                <TouchableOpacity onPress={() => navigation.navigate('AddVehicle')}>
                  <Text style={styles.noVehicleLink}>+ Add a vehicle first</Text>
                </TouchableOpacity>
              </View>
            ) : (
              vehicles.map((v) => (
                <TouchableOpacity
                  key={v._id}
                  style={[styles.vehicleOption, selectedVehicle?._id === v._id && styles.vehicleOptionActive]}
                  onPress={() => setSelectedVehicle(v)}
                >
                  <Text style={styles.vehicleOptionEmoji}>{v.image || '🚗'}</Text>
                  <View style={styles.vehicleOptionInfo}>
                    <Text style={styles.vehicleOptionName}>{v.name}</Text>
                    <Text style={styles.vehicleOptionSub}>
                      {v.brand} · {v.fuelType} · {v.overallHealth ?? 0}% Health · {v.mileage?.toLocaleString()} km
                    </Text>
                  </View>
                  <View style={[styles.radioOuter, selectedVehicle?._id === v._id && styles.radioOuterActive]}>
                    {selectedVehicle?._id === v._id && <View style={styles.radioInner} />}
                  </View>
                </TouchableOpacity>
              ))
            )}
          </View>

          {/* Passengers & Luggage */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>👥 Trip Details</Text>
            <View style={styles.rowInputs}>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Passengers</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="people-outline" size={16} color={Colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={styles.input} value={passengers} onChangeText={setPassengers} keyboardType="numeric" />
                </View>
              </View>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Luggage (kg)</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="cube-outline" size={16} color={Colors.textSecondary} style={styles.inputIcon} />
                  <TextInput style={styles.input} value={luggage} onChangeText={setLuggage} keyboardType="numeric" />
                </View>
              </View>
            </View>
          </View>

          {/* AI Tip */}
          <View style={styles.aiTip}>
            <Text style={styles.aiTipIcon}>🤖</Text>
            <Text style={styles.aiTipText}>
              AI will compute real distance via geocoding, estimate fuel cost, calculate vehicle readiness from your actual health stats, and generate personalised trip recommendations.
            </Text>
          </View>

          <GradientButton
            title={loading ? 'Analyzing…' : 'Analyze Trip with AI'}
            onPress={handleAnalyze}
            loading={loading}
            disabled={!to.trim() || !from.trim() || loading || vehicles.length === 0}
            icon="🤖"
            size="lg"
            style={styles.analyzeBtn}
          />
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16 },
  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  subtitle: { ...Typography.caption, color: Colors.textSecondary },
  scroll: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 40 },
  errorBanner: {
    flexDirection: 'row', alignItems: 'center', gap: 8,
    backgroundColor: '#ef444415', borderWidth: 1, borderColor: '#ef444440',
    borderRadius: Radius.md, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 14,
  },
  errorText: { flex: 1, color: '#ef4444', fontSize: 13, fontWeight: '500' },
  card: { backgroundColor: Colors.card, borderRadius: Radius.xl, padding: 16, borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 14 },
  cardTitle: { ...Typography.h4, color: Colors.primary, marginBottom: 14 },
  fieldLabel: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 8, marginTop: 4 },
  inputWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: Colors.cardDark, borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 6 },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, ...Typography.body, color: Colors.textPrimary },
  routeDivider: { flexDirection: 'row', alignItems: 'center', gap: 8, marginVertical: 4 },
  routeLine: { flex: 1, height: 1, backgroundColor: Colors.divider },
  rowInputs: { flexDirection: 'row', gap: 10 },
  halfWrap: { flex: 1 },
  vehicleOption: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: Radius.lg, borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 10, backgroundColor: Colors.cardDark },
  vehicleOptionActive: { borderColor: Colors.primary, backgroundColor: Colors.primary + '11' },
  vehicleOptionEmoji: { fontSize: 26, marginRight: 12 },
  vehicleOptionInfo: { flex: 1 },
  vehicleOptionName: { ...Typography.bodyBold, color: Colors.textPrimary },
  vehicleOptionSub: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  radioOuter: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: Colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioOuterActive: { borderColor: Colors.primary },
  radioInner: { width: 10, height: 10, borderRadius: 5, backgroundColor: Colors.primary },
  noVehicle: { alignItems: 'center', padding: 16 },
  noVehicleText: { ...Typography.caption, color: Colors.textSecondary, marginBottom: 8 },
  noVehicleLink: { ...Typography.captionBold, color: Colors.primary },
  aiTip: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: Colors.primary + '15', borderRadius: Radius.lg, padding: 14, marginBottom: 16, borderWidth: 1, borderColor: Colors.primary + '33' },
  aiTipIcon: { fontSize: 22 },
  aiTipText: { flex: 1, ...Typography.caption, color: Colors.textSecondary, lineHeight: 18 },
  analyzeBtn: { marginBottom: 20 },
});
