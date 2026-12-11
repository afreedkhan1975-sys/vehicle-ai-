import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform, Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

const FUEL_TYPES = ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'];
const TRANSMISSION = ['Automatic', 'Manual', 'AMT', 'CVT'];

const Field = ({
  label, value, onChangeText, placeholder, keyboard = 'default', autoCapitalize = 'sentences', isNumeric = false
}: any) => {
  const handleChange = (text: string) => {
    if (isNumeric || keyboard === 'numeric' || keyboard === 'number-pad') {
      const digitsOnly = text.replace(/[^0-9]/g, '');
      onChangeText(digitsOnly);
    } else {
      onChangeText(text);
    }
  };

  return (
    <View style={styles.fieldWrap}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.inputWrap}>
        <TextInput
          style={styles.input}
          value={value}
          onChangeText={handleChange}
          placeholder={placeholder}
          placeholderTextColor="#64748B"
          keyboardType={keyboard}
          autoCapitalize={autoCapitalize}
        />
      </View>
    </View>
  );
};

const Selector = ({ label, value, onSelect, options }: any) => (
  <View style={styles.fieldWrap}>
    <Text style={styles.label}>{label}</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.optionScroll}>
      {options.map((opt: string) => (
        <TouchableOpacity
          key={opt}
          style={[styles.optionPill, value === opt && styles.optionPillActive]}
          onPress={() => onSelect(opt)}
        >
          <Text style={[styles.optionText, value === opt && styles.optionTextActive]}>{opt}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  </View>
);

export default function AddVehicleScreen({ navigation, route }: any) {
  const safeTop = useSafeTop(8);
  const editing = route?.params?.vehicle;
  const [form, setForm] = useState({
    name: editing?.name || '',
    brand: editing?.brand || '',
    model: editing?.model || '',
    year: editing?.year?.toString() || '',
    fuelType: editing?.fuelType || 'Petrol',
    transmission: editing?.transmission || 'Automatic',
    mileage: editing?.mileage?.toString() || '',
    rangeKm: editing?.rangeKm?.toString() || '450',
    tankCapacity: editing?.fuelTankCapacity?.toString() || '',
    batteryHealth: editing?.batteryHealth?.toString() || '92',
    brakeHealth: editing?.brakeHealth?.toString() || '88',
    tyreHealth: editing?.tyreHealth?.toString() || '85',
    engineHealth: editing?.engineHealth?.toString() || '95',
    insurance: editing?.insuranceExpiry || '',
    lastService: editing?.lastService || '',
    plateNumber: editing?.plateNumber || '',
  });
  const [loading, setLoading] = useState(false);

  const set = (key: string, val: string) => setForm((f) => ({ ...f, [key]: val }));
  const clampPct = (val: string, fallback: number) => {
    const n = parseInt(val, 10);
    if (Number.isNaN(n)) return fallback;
    return Math.max(0, Math.min(100, n));
  };

  const handleSave = async () => {
    if (!form.name.trim() || !form.brand.trim() || !form.model.trim()) {
      if (Platform.OS === 'web') window.alert('Required Fields\n\nPlease enter Vehicle Name, Brand, and Model.');
      else Alert.alert('Required Fields', 'Please enter Vehicle Name, Brand, and Model.');
      return;
    }

    const engH = clampPct(form.engineHealth, 95);
    const batH = clampPct(form.batteryHealth, 92);
    const brkH = clampPct(form.brakeHealth, 88);
    const tyrH = clampPct(form.tyreHealth, 85);
    const overallH = Math.round((engH + batH + brkH + tyrH) / 4);
    const parsedRange = parseInt(form.rangeKm, 10);

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      year: parseInt(form.year, 10) || new Date().getFullYear(),
      fuelType: form.fuelType,
      transmission: form.transmission,
      mileage: parseInt(form.mileage, 10) || 0,
      rangeKm: !Number.isNaN(parsedRange) && parsedRange > 0 ? parsedRange : 450,
      fuelTankCapacity: parseInt(form.tankCapacity, 10) || 50,
      engineHealth: engH,
      batteryHealth: batH,
      brakeHealth: brkH,
      tyreHealth: tyrH,
      overallHealth: overallH,
      insuranceExpiry: form.insurance.trim() || '2026-12-31',
      lastService: form.lastService.trim() || '2025-01-01',
      plateNumber: form.plateNumber.trim() || 'TN 01 AB 1234',
      status: overallH >= 75 ? 'Ready' : 'Needs Service',
      image: form.fuelType === 'Electric' ? '⚡' : '🚗',
      color: '#38BDF8',
    };

    setLoading(true);
    try {
      if (editing) {
        const vId = editing._id || editing.id;
        await apiService.updateVehicle(vId, payload);
      } else {
        await apiService.addVehicle(payload);
      }
      navigation.goBack();
    } catch (err: any) {
      const errorMsg = err?.response?.data?.message || err?.response?.data?.error || 'Failed to save vehicle details to database.';
      if (Platform.OS === 'web') window.alert(`Error\n\n${errorMsg}`);
      else Alert.alert('Error', errorMsg);
    } finally {
      setLoading(false);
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
          <Text style={styles.title}>{editing ? 'Edit Fleet Vehicle' : 'Register New Vehicle'}</Text>
          <Text style={styles.subtitle}>Enter telematics, specs & initial diagnostic health</Text>
        </View>
      </View>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
          
          <GlassCard style={styles.card} padding={16}>
            <View style={styles.sectionHeader}>
              <Ionicons name="car-sport-outline" size={18} color="#38BDF8" />
              <Text style={styles.sectionTitle}>Basic Identification</Text>
            </View>

            <Field label="Display Name" value={form.name} onChangeText={(v: string) => set('name', v)} placeholder="e.g. Executive Sedan" />
            <Field label="Brand / Manufacturer" value={form.brand} onChangeText={(v: string) => set('brand', v)} placeholder="e.g. Tesla, Honda" />
            <Field label="Model Name" value={form.model} onChangeText={(v: string) => set('model', v)} placeholder="e.g. Model 3, City" />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Model Year" value={form.year} onChangeText={(v: string) => set('year', v)} placeholder="2023" keyboard="numeric" isNumeric />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="License Plate" value={form.plateNumber} onChangeText={(v: string) => set('plateNumber', v)} placeholder="TN 09 AB 1234" autoCapitalize="characters" />
              </View>
            </View>
          </GlassCard>

          <GlassCard style={styles.card} padding={16}>
            <View style={styles.sectionHeader}>
              <Ionicons name="options-outline" size={18} color="#38BDF8" />
              <Text style={styles.sectionTitle}>Powertrain & Specs</Text>
            </View>

            <Selector label="Fuel / Powertrain" value={form.fuelType} onSelect={(v: string) => set('fuelType', v)} options={FUEL_TYPES} />
            <Selector label="Transmission" value={form.transmission} onSelect={(v: string) => set('transmission', v)} options={TRANSMISSION} />

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Odometer (km)" value={form.mileage} onChangeText={(v: string) => set('mileage', v)} placeholder="18500" keyboard="numeric" isNumeric />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Estimated Range (km)" value={form.rangeKm} onChangeText={(v: string) => set('rangeKm', v)} placeholder="450" keyboard="numeric" isNumeric />
              </View>
            </View>
            <Field label="Tank / Battery Capacity (L / kWh)" value={form.tankCapacity} onChangeText={(v: string) => set('tankCapacity', v)} placeholder="50" keyboard="numeric" isNumeric />
          </GlassCard>

          <GlassCard style={styles.card} padding={16}>
            <View style={styles.sectionHeader}>
              <Ionicons name="shield-checkmark-outline" size={18} color="#38BDF8" />
              <Text style={styles.sectionTitle}>Initial Health Scores (%)</Text>
            </View>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Engine / Motor" value={form.engineHealth} onChangeText={(v: string) => set('engineHealth', v)} keyboard="numeric" isNumeric />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Battery" value={form.batteryHealth} onChangeText={(v: string) => set('batteryHealth', v)} keyboard="numeric" isNumeric />
              </View>
            </View>

            <View style={styles.row}>
              <View style={{ flex: 1 }}>
                <Field label="Brakes" value={form.brakeHealth} onChangeText={(v: string) => set('brakeHealth', v)} keyboard="numeric" isNumeric />
              </View>
              <View style={{ flex: 1 }}>
                <Field label="Tyres" value={form.tyreHealth} onChangeText={(v: string) => set('tyreHealth', v)} keyboard="numeric" isNumeric />
              </View>
            </View>
          </GlassCard>

          <TouchableOpacity
            style={styles.saveBtn}
            onPress={handleSave}
            disabled={loading}
            activeOpacity={0.85}
          >
            <Ionicons name="checkmark-circle-outline" size={18} color="#FFFFFF" />
            <Text style={styles.saveBtnText}>{loading ? 'Saving to Garage...' : editing ? 'Save Changes' : 'Register Vehicle'}</Text>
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
  card: {
    marginBottom: 14,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  fieldWrap: {
    marginBottom: 12,
  },
  label: {
    fontSize: 12,
    fontWeight: '600',
    color: '#CBD5E1',
    marginBottom: 6,
  },
  inputWrap: {
    backgroundColor: '#050811',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 44,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  input: {
    fontSize: 14,
    color: '#F8FAFC',
    outlineStyle: 'none',
  } as any,
  row: {
    flexDirection: 'row',
    gap: 10,
  },
  optionScroll: {
    flexDirection: 'row',
  },
  optionPill: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    backgroundColor: '#050811',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginRight: 8,
  },
  optionPillActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: '#0284C7',
  },
  optionText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
  optionTextActive: {
    color: '#38BDF8',
    fontWeight: '700',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 8,
    shadowColor: '#0284C7',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
