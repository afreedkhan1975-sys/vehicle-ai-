import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function FuelCostScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null);
  const [distance, setDistance] = useState('350');
  const [efficiency, setEfficiency] = useState('16.5');
  const [price, setPrice] = useState('102.5');
  const [fuelType, setFuelType] = useState('Petrol');

  useEffect(() => {
    (async () => {
      try {
        const list = await apiService.getVehicles();
        setVehicles(list || []);
      } catch {}
    })();
  }, []);

  const applyVehiclePreset = (v: any) => {
    setSelectedVehicleId(v._id || v.id);
    const ft = ['Petrol', 'Diesel', 'CNG', 'Electric'].includes(v.fuelType) ? v.fuelType : 'Petrol';
    setFuelType(ft);
    if (ft === 'Electric') {
      setPrice('8.5');
      setEfficiency('6.5');
    } else if (ft === 'CNG') {
      setPrice('86.5');
      setEfficiency('22.0');
    } else if (ft === 'Diesel') {
      setPrice('94.2');
      setEfficiency('18.0');
    } else {
      setPrice('102.5');
      setEfficiency('16.5');
    }
  };

  const distVal = parseFloat(distance) || 0;
  const effVal = Math.max(0.1, parseFloat(efficiency) || 1);
  const priceVal = parseFloat(price) || 0;

  const litersNeeded = distVal / effVal;
  const totalCost = litersNeeded * priceVal;
  const costPerKm = distVal > 0 ? totalCost / distVal : 0;

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Fuel & Energy Calculator</Text>
          <Text style={styles.subtitle}>Estimate trip expenditure & fuel consumption</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Results Summary Card */}
          <GlassCard style={styles.resultCard} padding={20}>
            <Text style={styles.resultLabel}>ESTIMATED TRIP COST</Text>
            <Text style={styles.resultCost}>₹{totalCost.toFixed(2)}</Text>

            <View style={styles.metricsRow}>
              <View style={styles.metricCell}>
                <Ionicons name="water-outline" size={18} color="#38BDF8" />
                <Text style={styles.metricVal}>{litersNeeded.toFixed(1)} {fuelType === 'Electric' ? 'kWh' : 'Litres'}</Text>
                <Text style={styles.metricLbl}>Required</Text>
              </View>
              <View style={styles.metricDivider} />
              <View style={styles.metricCell}>
                <Ionicons name="cash-outline" size={18} color="#10B981" />
                <Text style={styles.metricVal}>₹{costPerKm.toFixed(2)}</Text>
                <Text style={styles.metricLbl}>Per Kilometer</Text>
              </View>
            </View>
          </GlassCard>

          {/* Fleet Vehicle Preset Selector */}
          {vehicles.length > 0 && (
            <GlassCard style={styles.inputCard} padding={14}>
              <Text style={styles.fieldLabel}>Auto-Fill From Fleet Vehicle</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {vehicles.map((v) => {
                  const id = v._id || v.id;
                  const active = selectedVehicleId === id;
                  return (
                    <TouchableOpacity
                      key={id}
                      onPress={() => applyVehiclePreset(v)}
                      style={{
                        paddingHorizontal: 12,
                        paddingVertical: 7,
                        borderRadius: 16,
                        marginRight: 8,
                        backgroundColor: active ? '#0EA5E9' : 'rgba(14, 165, 233, 0.14)',
                        borderWidth: 1,
                        borderColor: active ? '#38BDF8' : 'rgba(56, 189, 248, 0.34)',
                      }}
                    >
                      <Text style={{ fontSize: 12, fontWeight: '700', color: active ? '#FFFFFF' : '#38BDF8' }}>
                        {v.name || `${v.brand} ${v.model}`} ({v.fuelType})
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </GlassCard>
          )}

          {/* Fuel Type Selector */}
          <GlassCard style={styles.inputCard} padding={16}>
            <Text style={styles.fieldLabel}>Fuel / Energy Type</Text>
            <View style={styles.typeGrid}>
              {['Petrol', 'Diesel', 'CNG', 'Electric'].map((type) => (
                <TouchableOpacity
                  key={type}
                  style={[styles.typeBtn, fuelType === type && styles.typeBtnActive]}
                  onPress={() => {
                    setFuelType(type);
                    if (type === 'Electric') {
                      setPrice('8.5');
                      setEfficiency('6.2');
                    } else if (type === 'CNG') {
                      setPrice('82.0');
                      setEfficiency('22.0');
                    } else if (type === 'Diesel') {
                      setPrice('92.4');
                      setEfficiency('18.0');
                    } else {
                      setPrice('102.5');
                      setEfficiency('16.5');
                    }
                  }}
                  activeOpacity={0.8}
                >
                  <Ionicons
                    name={type === 'Electric' ? 'flash-outline' : 'flame-outline'}
                    size={16}
                    color={fuelType === type ? '#0284C7' : '#64748B'}
                  />
                  <Text style={[styles.typeBtnText, fuelType === type && styles.typeBtnTextActive]}>{type}</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={styles.fieldLabel}>Trip Distance (km)</Text>
            <View style={styles.inputWrap}>
              <Ionicons name="navigate-outline" size={16} color="#64748B" style={styles.inputIcon} />
              <TextInput style={styles.input} value={distance} onChangeText={setDistance} keyboardType="numeric" />
            </View>

            <Text style={styles.fieldLabel}>
              {fuelType === 'Electric' ? 'Efficiency (km / kWh)' : 'Mileage (km / L)'}
            </Text>
            <View style={styles.inputWrap}>
              <Ionicons name="speedometer-outline" size={16} color="#64748B" style={styles.inputIcon} />
              <TextInput style={styles.input} value={efficiency} onChangeText={setEfficiency} keyboardType="numeric" />
            </View>

            <Text style={styles.fieldLabel}>
              {fuelType === 'Electric' ? 'Energy Tariff (₹ / kWh)' : 'Fuel Price (₹ / L)'}
            </Text>
            <View style={styles.inputWrap}>
              <Ionicons name="pricetag-outline" size={16} color="#64748B" style={styles.inputIcon} />
              <TextInput style={styles.input} value={price} onChangeText={setPrice} keyboardType="numeric" />
            </View>
          </GlassCard>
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
  title: {
    fontSize: 20,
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
  resultCard: {
    alignItems: 'center',
    marginBottom: 14,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  resultLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
    letterSpacing: 0.8,
  },
  resultCost: {
    fontSize: 36,
    fontWeight: '800',
    color: '#38BDF8',
    marginVertical: 4,
  },
  metricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    width: '100%',
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(56, 189, 248, 0.34)',
  },
  metricCell: {
    alignItems: 'center',
  },
  metricVal: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginTop: 2,
  },
  metricLbl: {
    fontSize: 11,
    color: '#64748B',
  },
  metricDivider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(56, 189, 248, 0.34)',
  },
  inputCard: {
    marginBottom: 14,
  },
  fieldLabel: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
    marginTop: 4,
  },
  typeGrid: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  typeBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  typeBtnActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: '#0284C7',
  },
  typeBtnText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  typeBtnTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  inputWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 10,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: '#F8FAFC',
    fontWeight: '500',
    outlineStyle: 'none',
  } as any,
});
