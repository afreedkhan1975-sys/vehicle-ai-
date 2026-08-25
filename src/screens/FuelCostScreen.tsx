import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, StatusBar, ActivityIndicator } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';
import GradientButton from '../components/GradientButton';
import { apiService } from '../services/api';

export default function FuelCostScreen({ navigation }: any) {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(null);
  const [loadingVehicles, setLoadingVehicles] = useState(true);

  const [distance, setDistance] = useState('347');
  const [mileage, setMileage] = useState('18.4');
  const [fuelPrice, setFuelPrice] = useState('102.50');
  const [calculated, setCalculated] = useState(false);

  useEffect(() => {
    async function loadUserVehicles() {
      try {
        const data = await apiService.getVehicles();
        if (data && data.length > 0) {
          setVehicles(data);
          selectVehicle(data[0]);
        }
      } catch (err) {
        console.error('Failed to fetch vehicles for fuel estimator:', err);
      } finally {
        setLoadingVehicles(false);
      }
    }
    loadUserVehicles();
  }, []);

  const selectVehicle = (v: any) => {
    setSelectedVehicle(v);
    const isEV = v.fuelType === 'Electric';
    if (isEV) {
      setMileage('6.0');
      setFuelPrice('15.00');
    } else {
      const estimatedMileage = v.fuelType === 'Diesel' ? '20.5' : '17.5';
      setMileage(estimatedMileage);
      setFuelPrice(v.fuelType === 'Diesel' ? '92.40' : '102.50');
    }
  };

  const distNum = parseFloat(distance) || 0;
  const mileageNum = parseFloat(mileage) || 1;
  const priceNum = parseFloat(fuelPrice) || 0;
  const isEV = selectedVehicle?.fuelType === 'Electric';
  const unitLabel = isEV ? 'kWh' : 'L';
  const fuelRequired = (distNum / mileageNum).toFixed(2);
  const totalCost = (parseFloat(fuelRequired) * priceNum).toFixed(0);
  const savingTip = parseFloat(mileage) < 15 ? 'Service your vehicle to improve mileage by 20%' : 'Your fuel efficiency is optimal!';

  const FUEL_STATIONS = [
    { name: 'BPCL Petrol', price: 102.5, distance: '1.2 km', type: '⛽' },
    { name: 'HP Petrol', price: 101.9, distance: '4.1 km', type: '⛽' },
    { name: 'Tesla Supercharger', price: 14.8, distance: '3.5 km', type: '⚡' },
    { name: 'Tata Power EV', price: 12.5, distance: '5.8 km', type: '⚡' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>⛽ Fuel Cost Estimator</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Vehicle Selection Selector */}
        {vehicles.length > 0 && (
          <GlassCard style={styles.card}>
            <Text style={styles.cardTitle}>🚗 Select Vehicle from Garage</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.vScroll}>
              {vehicles.map((v) => {
                const isSelected = (selectedVehicle?._id || selectedVehicle?.id) === (v._id || v.id);
                return (
                  <TouchableOpacity
                    key={v._id || v.id}
                    style={[styles.vPill, isSelected && styles.vPillActive]}
                    onPress={() => selectVehicle(v)}
                  >
                    <Text style={styles.vIcon}>{v.fuelType === 'Electric' ? '⚡' : '🚗'}</Text>
                    <View>
                      <Text style={[styles.vName, isSelected && styles.vNameActive]}>{v.name}</Text>
                      <Text style={styles.vSub}>{v.fuelType} · {v.brand}</Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </GlassCard>
        )}

        {/* Input Card */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>📊 Trip Parameters ({selectedVehicle ? selectedVehicle.name : 'Custom'})</Text>
          {[
            { label: '📍 Distance (km)', key: 'distance', value: distance, set: setDistance },
            { label: `⚡ Mileage (km/${unitLabel})`, key: 'mileage', value: mileage, set: setMileage },
            { label: `💰 Fuel/Charge Price (₹ per ${unitLabel})`, key: 'price', value: fuelPrice, set: setFuelPrice },
          ].map(({ label, key, value, set }) => (
            <View key={key} style={styles.field}>
              <Text style={styles.fieldLabel}>{label}</Text>
              <View style={styles.inputWrap}>
                <TextInput
                  style={styles.input}
                  value={value}
                  onChangeText={set}
                  keyboardType="decimal-pad"
                  placeholderTextColor={Colors.textMuted}
                />
              </View>
            </View>
          ))}
          <GradientButton title="Calculate" onPress={() => setCalculated(true)} icon="🧮" size="md" />
        </GlassCard>

        {/* Results Card */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>💡 Cost Breakdown</Text>
          <View style={styles.resultGrid}>
            {[
              { icon: '📍', label: 'Distance', value: `${distNum} km`, color: Colors.secondary },
              { icon: '⛽', label: 'Fuel Required', value: `${fuelRequired} L`, color: Colors.primary },
              { icon: '💰', label: 'Total Cost', value: `₹${parseInt(totalCost).toLocaleString()}`, color: Colors.success },
              { icon: '🚗', label: 'Mileage', value: `${mileageNum} km/L`, color: Colors.warning },
            ].map(({ icon, label, value, color }) => (
              <View key={label} style={[styles.resultItem, { borderColor: color + '33' }]}>
                <Text style={styles.resultIcon}>{icon}</Text>
                <Text style={[styles.resultValue, { color }]}>{value}</Text>
                <Text style={styles.resultLabel}>{label}</Text>
              </View>
            ))}
          </View>
        </GlassCard>

        {/* Savings Tip */}
        <GlassCard style={styles.card}>
          <Text style={styles.cardTitle}>💚 Fuel Saving Tips</Text>
          {[
            { icon: '🌡️', tip: 'Maintain tyre pressure at 32-35 PSI to improve mileage by 3%' },
            { icon: '⚡', tip: 'Use cruise control on highways to save up to 15% fuel' },
            { icon: '🔧', tip: savingTip },
            { icon: '🛣️', tip: 'Drive at 60-80 km/h for optimal fuel efficiency' },
            { icon: '❄️', tip: 'Limit AC usage in city traffic to save up to 10% fuel' },
          ].map(({ icon, tip }, i) => (
            <View key={i} style={styles.tipRow}>
              <Text style={styles.tipIcon}>{icon}</Text>
              <Text style={styles.tipText}>{tip}</Text>
            </View>
          ))}
        </GlassCard>

        {/* Nearby Fuel Stations */}
        <GlassCard style={[styles.card, { marginBottom: 100 }]}>
          <Text style={styles.cardTitle}>📍 Nearby Fuel Stations</Text>
          {FUEL_STATIONS.map((station, i) => (
            <View key={i} style={styles.stationRow}>
              <Text style={styles.stationType}>{station.type}</Text>
              <View style={styles.stationInfo}>
                <Text style={styles.stationName}>{station.name}</Text>
                <Text style={styles.stationDist}>{station.distance} away</Text>
              </View>
              <View style={styles.stationPrice}>
                <Text style={styles.stationPriceVal}>₹{station.price}</Text>
                <Text style={styles.stationPriceLbl}>per unit</Text>
              </View>
            </View>
          ))}
        </GlassCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16 },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  scroll: { paddingHorizontal: 20, paddingTop: 12 },
  card: { marginBottom: 14 },
  cardTitle: { ...Typography.h4, color: Colors.primary, marginBottom: 14 },
  field: { marginBottom: 12 },
  fieldLabel: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 8 },
  inputWrap: { backgroundColor: Colors.cardDark, borderRadius: Radius.lg, paddingHorizontal: 14, paddingVertical: 13, borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 4 },
  input: { ...Typography.body, color: Colors.textPrimary },
  resultGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  resultItem: { width: '47%', alignItems: 'center', backgroundColor: Colors.cardDark, borderRadius: Radius.lg, padding: 14, borderWidth: 1 },
  resultIcon: { fontSize: 24, marginBottom: 6 },
  resultValue: { fontSize: 18, fontWeight: '800' },
  resultLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  tipRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, marginBottom: 10 },
  tipIcon: { fontSize: 18 },
  tipText: { flex: 1, ...Typography.caption, color: Colors.textSecondary, lineHeight: 18 },
  stationRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 12 },
  stationType: { fontSize: 28 },
  stationInfo: { flex: 1 },
  stationName: { ...Typography.bodyBold, color: Colors.textPrimary },
  stationDist: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  stationPrice: { alignItems: 'flex-end' },
  stationPriceVal: { ...Typography.bodyBold, color: Colors.primary },
  stationPriceLbl: { ...Typography.tiny, color: Colors.textMuted },
  vScroll: { gap: 10, paddingVertical: 4 },
  vPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: Radius.lg,
    backgroundColor: Colors.cardDark,
    borderWidth: 1,
    borderColor: Colors.glassBorder,
    gap: 8,
  },
  vPillActive: {
    backgroundColor: Colors.primary + '22',
    borderColor: Colors.primary,
  },
  vIcon: { fontSize: 20 },
  vName: { ...Typography.captionBold, color: Colors.textSecondary },
  vNameActive: { color: Colors.primary },
  vSub: { ...Typography.tiny, color: Colors.textMuted },
});
