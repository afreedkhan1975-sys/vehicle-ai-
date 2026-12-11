import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform, ActivityIndicator,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function TripPlannerScreen({ navigation }: any) {
  const safeTop = useSafeTop(6);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [date, setDate] = useState(() => new Date().toISOString().split('T')[0]);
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
      <StatusBar barStyle="light-content" backgroundColor="#050811" />
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <View style={styles.headerRow}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>
          <Text style={styles.title}>AI Trip Planner</Text>
          <View style={{ width: 38 }} />
        </View>
        <Text style={styles.subtitle}>Real-time route, fuel & vehicle readiness analysis</Text>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {!!error && (
            <View style={styles.errorBanner}>
              <Ionicons name="alert-circle" size={18} color="#F87171" />
              <Text style={styles.errorText}>{error}</Text>
            </View>
          )}

          {/* Route Card */}
          <GlassCard style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="map-outline" size={18} color="#38BDF8" />
              <Text style={styles.cardTitle}>Route Specification</Text>
            </View>

            <Text style={styles.fieldLabel}>Origin Location</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="radio-button-on" size={16} color="#10B981" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={from}
                onChangeText={(v) => { setFrom(v); setError(''); }}
                placeholder="e.g. Chennai, Mumbai, Delhi"
                placeholderTextColor="#64748B"
              />
            </View>

            <View style={styles.routeDivider}>
              <View style={styles.routeLine} />
              <TouchableOpacity style={styles.swapBtn} onPress={() => { const tmp = from; setFrom(to); setTo(tmp); }}>
                <Ionicons name="swap-vertical" size={18} color="#38BDF8" />
              </TouchableOpacity>
              <View style={styles.routeLine} />
            </View>

            <Text style={styles.fieldLabel}>Destination Location</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="location" size={16} color="#EF4444" style={styles.inputIcon} />
              <TextInput
                style={styles.input}
                value={to}
                onChangeText={(v) => { setTo(v); setError(''); }}
                placeholder="Where are you travelling to?"
                placeholderTextColor="#64748B"
              />
            </View>
          </GlassCard>

          {/* Date & Time */}
          <GlassCard style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="calendar-outline" size={18} color="#38BDF8" />
              <Text style={styles.cardTitle}>Schedule Details</Text>
            </View>
            <View style={styles.rowInputs}>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Departure Date</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="calendar-outline" size={16} color="#64748B" style={styles.inputIcon} />
                  <TextInput style={styles.input} value={date} onChangeText={setDate} placeholder="YYYY-MM-DD" placeholderTextColor="#64748B" />
                </View>
              </View>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Departure Time</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="time-outline" size={16} color="#64748B" style={styles.inputIcon} />
                  <TextInput style={styles.input} value={time} onChangeText={setTime} placeholder="HH:MM AM/PM" placeholderTextColor="#64748B" />
                </View>
              </View>
            </View>
          </GlassCard>

          {/* Vehicle Selection */}
          <GlassCard style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="car-sport-outline" size={18} color="#38BDF8" />
              <Text style={styles.cardTitle}>Assigned Fleet Vehicle</Text>
            </View>
            {vehiclesLoading ? (
              <ActivityIndicator color="#38BDF8" style={{ padding: 20 }} />
            ) : vehicles.length === 0 ? (
              <View style={styles.noVehicle}>
                <Text style={styles.noVehicleText}>No vehicles registered in fleet.</Text>
                <TouchableOpacity onPress={() => navigation.navigate('AddVehicle')}>
                  <Text style={styles.noVehicleLink}>+ Add vehicle first</Text>
                </TouchableOpacity>
              </View>
            ) : (
              vehicles.map((v) => (
                <TouchableOpacity
                  key={v._id}
                  style={[styles.vehicleOption, selectedVehicle?._id === v._id && styles.vehicleOptionActive]}
                  onPress={() => setSelectedVehicle(v)}
                  activeOpacity={0.8}
                >
                  <View style={styles.vehicleIconWrap}>
                    <Ionicons name="car-sport-outline" size={20} color="#38BDF8" />
                  </View>
                  <View style={styles.vehicleOptionInfo}>
                    <Text style={styles.vehicleOptionName}>{v.name}</Text>
                    <Text style={styles.vehicleOptionSub}>
                      {v.brand} · {v.fuelType} · {v.overallHealth ?? 0}% Health · {(v.mileage || 0).toLocaleString()} km
                    </Text>
                  </View>
                  <Ionicons
                    name={selectedVehicle?._id === v._id ? "radio-button-on" : "radio-button-off"}
                    size={20}
                    color={selectedVehicle?._id === v._id ? "#0284C7" : "#CBD5E1"}
                  />
                </TouchableOpacity>
              ))
            )}
          </GlassCard>

          {/* Passengers & Payload */}
          <GlassCard style={styles.card}>
            <View style={styles.cardTitleRow}>
              <Ionicons name="people-outline" size={18} color="#38BDF8" />
              <Text style={styles.cardTitle}>Payload & Passengers</Text>
            </View>
            <View style={styles.rowInputs}>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Passengers</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="person-outline" size={16} color="#64748B" style={styles.inputIcon} />
                  <TextInput style={styles.input} value={passengers} onChangeText={setPassengers} keyboardType="numeric" />
                </View>
              </View>
              <View style={styles.halfWrap}>
                <Text style={styles.fieldLabel}>Luggage (kg)</Text>
                <View style={styles.inputWrap}>
                  <Ionicons name="cube-outline" size={16} color="#64748B" style={styles.inputIcon} />
                  <TextInput style={styles.input} value={luggage} onChangeText={setLuggage} keyboardType="numeric" />
                </View>
              </View>
            </View>
          </GlassCard>

          {/* AI Info Tip */}
          <View style={styles.aiTip}>
            <Ionicons name="sparkles" size={20} color="#38BDF8" />
            <Text style={styles.aiTipText}>
              AeroTwin AI evaluates real-time location geocoding, live weather, powertrain telemetry, and fuel costs to generate custom route recommendations.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.analyzeBtnWrap}
            onPress={handleAnalyze}
            disabled={!to.trim() || !from.trim() || loading || vehicles.length === 0}
            activeOpacity={0.85}
          >
            <LinearGradient
              colors={(!to.trim() || !from.trim() || loading) ? ['#94A3B8', '#64748B'] : ['#0284C7', '#2563EB']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.analyzeGradient}
            >
              <Text style={styles.analyzeBtnText}>
                {loading ? 'Analyzing Route...' : 'Run AI Trip Analysis'}
              </Text>
              <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
            </LinearGradient>
          </TouchableOpacity>
        </ScrollView>
      </KeyboardAvoidingView>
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
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 13,
    color: '#64748B',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 10,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 14,
  },
  errorText: {
    flex: 1,
    color: '#F87171',
    fontSize: 13,
    fontWeight: '500',
  },
  card: {
    marginBottom: 14,
    padding: 16,
  },
  cardTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderRadius: 12,
    paddingHorizontal: 14,
    height: 46,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  inputIcon: {
    marginRight: 10,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#F8FAFC',
    fontWeight: '500',
    outlineStyle: 'none',
  } as any,
  routeDivider: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginVertical: 8,
  },
  routeLine: {
    flex: 1,
    height: 1,
    backgroundColor: '#E2E8F0',
  },
  swapBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  rowInputs: {
    flexDirection: 'row',
    gap: 10,
  },
  halfWrap: {
    flex: 1,
  },
  vehicleOption: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 8,
    backgroundColor: '#050811',
  },
  vehicleOptionActive: {
    borderColor: '#0284C7',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
  },
  vehicleIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: '#0D1526',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  vehicleOptionInfo: {
    flex: 1,
  },
  vehicleOptionName: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  vehicleOptionSub: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  noVehicle: {
    alignItems: 'center',
    padding: 16,
  },
  noVehicleText: {
    fontSize: 13,
    color: '#64748B',
  },
  noVehicleLink: {
    fontSize: 13,
    fontWeight: '700',
    color: '#38BDF8',
    marginTop: 4,
  },
  aiTip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderRadius: 14,
    padding: 14,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  aiTipText: {
    flex: 1,
    fontSize: 12,
    color: '#38BDF8',
    lineHeight: 18,
  },
  analyzeBtnWrap: {
    borderRadius: 12,
    overflow: 'hidden',
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 20,
  },
  analyzeGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 48,
    gap: 8,
  },
  analyzeBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
