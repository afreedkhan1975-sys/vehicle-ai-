import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput,
  TouchableOpacity, StatusBar, KeyboardAvoidingView, Platform,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography, Shadow } from '../theme';
import GradientButton from '../components/GradientButton';

import { Alert } from 'react-native';
import { apiService } from '../services/api';

const FUEL_TYPES = ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'CNG'];
const TRANSMISSION = ['Automatic', 'Manual', 'AMT', 'CVT'];

// ─── Top-level Form Components (Prevents focus loss & enforces input data types) ─────
const Field = ({
  label, value, onChangeText, placeholder, keyboard = 'default', autoCapitalize = 'sentences', isNumeric = false
}: any) => {
  const handleChange = (text: string) => {
    if (isNumeric || keyboard === 'numeric' || keyboard === 'number-pad') {
      // Strict numeric filtering (only digits 0-9)
      const digitsOnly = text.replace(/[^0-9]/g, '');
      onChangeText(digitsOnly);
    } else {
      // Alphanumeric text (letters, numbers, spaces allowed)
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
          placeholderTextColor={Colors.textMuted}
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
          <Text style={[value === opt ? styles.optionTextActive : styles.optionText]}>{opt}</Text>
        </TouchableOpacity>
      ))}
    </ScrollView>
  </View>
);

export default function AddVehicleScreen({ navigation, route }: any) {
  const editing = route?.params?.vehicle;
  const [form, setForm] = useState({
    name: editing?.name || '',
    brand: editing?.brand || '',
    model: editing?.model || '',
    year: editing?.year?.toString() || '',
    fuelType: editing?.fuelType || 'Petrol',
    transmission: editing?.transmission || 'Automatic',
    mileage: editing?.mileage?.toString() || '',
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

  const handleSave = async () => {
    if (!form.name.trim() || !form.brand.trim() || !form.model.trim()) {
      Alert.alert('Required Fields', 'Please enter Vehicle Name, Brand, and Model.');
      return;
    }

    const engH = parseInt(form.engineHealth, 10) || 95;
    const batH = parseInt(form.batteryHealth, 10) || 92;
    const brkH = parseInt(form.brakeHealth, 10) || 88;
    const tyrH = parseInt(form.tyreHealth, 10) || 85;
    const overallH = Math.round((engH + batH + brkH + tyrH) / 4);

    const payload = {
      name: form.name.trim(),
      brand: form.brand.trim(),
      model: form.model.trim(),
      year: parseInt(form.year, 10) || new Date().getFullYear(),
      fuelType: form.fuelType,
      transmission: form.transmission,
      mileage: parseInt(form.mileage, 10) || 0,
      fuelTankCapacity: parseInt(form.tankCapacity, 10) || 50,
      batteryHealth: batH,
      brakeHealth: brkH,
      tyreHealth: tyrH,
      engineHealth: engH,
      overallHealth: overallH,
      insuranceExpiry: form.insurance.trim() || '2026-12-31',
      lastService: form.lastService.trim() || '2026-01-15',
      plateNumber: form.plateNumber.trim() || 'TN 01 AB 1234',
      status: overallH >= 75 ? 'Ready' : 'Needs Service',
      rangeKm: form.fuelType === 'Electric' ? 450 : 650,
    };

    try {
      setLoading(true);
      const vId = editing?._id || editing?.id;
      if (vId) {
        await apiService.updateVehicle(vId, payload);
      } else {
        await apiService.addVehicle(payload);
      }
      navigation.goBack();
    } catch (err: any) {
      console.error('Save vehicle error:', err);
      Alert.alert('Save Error', err?.response?.data?.message || err?.message || 'Failed to save vehicle. Please check network connection.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={[Colors.background, Colors.backgroundSecondary]} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>{editing ? 'Edit Vehicle' : 'Add Vehicle'}</Text>
        <View style={{ width: 38 }} />
      </LinearGradient>

      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>

          {/* Icon Section */}
          <View style={styles.iconSection}>
            <LinearGradient colors={[Colors.card, Colors.cardDark]} style={styles.iconCircle}>
              <Text style={styles.carIcon}>{form.fuelType === 'Electric' ? '⚡' : '🚗'}</Text>
            </LinearGradient>
            <Text style={styles.iconHint}>Registering {form.fuelType} vehicle for garage</Text>
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Basic Information</Text>
            {/* Alphanumeric fields: letters + numbers + spaces */}
            <Field label="Vehicle Name *" value={form.name} onChangeText={(v: string) => set('name', v)} placeholder="e.g. My Tesla Model 3" autoCapitalize="words" />
            <Field label="Brand / Make *" value={form.brand} onChangeText={(v: string) => set('brand', v)} placeholder="e.g. Tesla, Honda, BMW, Tata" autoCapitalize="words" />
            <Field label="Model *" value={form.model} onChangeText={(v: string) => set('model', v)} placeholder="e.g. Model 3, City ZX, Nexon EV" autoCapitalize="words" />
            {/* Strict numeric fields */}
            <Field label="Manufacturing Year *" value={form.year} onChangeText={(v: string) => set('year', v)} placeholder="e.g. 2023" keyboard="numeric" isNumeric />
            {/* Alphanumeric uppercase plate number */}
            <Field label="Number / License Plate" value={form.plateNumber} onChangeText={(v: string) => set('plateNumber', v)} placeholder="e.g. TN 09 AB 1234" autoCapitalize="characters" />
            <Selector label="Fuel / Powertrain Type *" value={form.fuelType} onSelect={(v: string) => set('fuelType', v)} options={FUEL_TYPES} />
            <Selector label="Transmission *" value={form.transmission} onSelect={(v: string) => set('transmission', v)} options={TRANSMISSION} />
            {/* Strict numeric fields */}
            <Field label="Odometer / Total Distance (km)" value={form.mileage} onChangeText={(v: string) => set('mileage', v)} placeholder="e.g. 18500" keyboard="numeric" isNumeric />
            <Field
              label={form.fuelType === 'Electric' ? 'Battery Capacity (kWh)' : 'Fuel Tank Capacity (L)'}
              value={form.tankCapacity}
              onChangeText={(v: string) => set('tankCapacity', v)}
              placeholder={form.fuelType === 'Electric' ? 'e.g. 60' : 'e.g. 45'}
              keyboard="numeric"
              isNumeric
            />
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Health & Diagnostics (0-100%)</Text>
            {[
              { label: '⚙️ Engine / Motor Health (%)', key: 'engineHealth' },
              { label: '🔋 Battery Health (%)', key: 'batteryHealth' },
              { label: '🔧 Brake Health (%)', key: 'brakeHealth' },
              { label: '⚫ Tyre Health (%)', key: 'tyreHealth' },
            ].map(({ label, key }) => (
              <Field key={key} label={label} value={(form as any)[key]} onChangeText={(v: string) => set(key, v)} placeholder="e.g. 90" keyboard="numeric" isNumeric />
            ))}
          </View>

          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Service & Legal Dates</Text>
            <Field label="Insurance Expiry Date" value={form.insurance} onChangeText={(v: string) => set('insurance', v)} placeholder="YYYY-MM-DD (e.g. 2026-12-31)" />
            <Field label="Last Service Date" value={form.lastService} onChangeText={(v: string) => set('lastService', v)} placeholder="YYYY-MM-DD (e.g. 2026-01-15)" />
          </View>

          <GradientButton
            title={editing ? 'Save Changes' : 'Register Vehicle'}
            onPress={handleSave}
            loading={loading}
            icon={editing ? '💾' : '🚗'}
            size="lg"
            style={styles.saveBtn}
          />

        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  scroll: { paddingHorizontal: 20, paddingBottom: 100 },
  iconSection: { alignItems: 'center', marginVertical: 20 },
  iconCircle: {
    width: 88, height: 88, borderRadius: 44,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  carIcon: { fontSize: 42 },
  iconHint: { ...Typography.tiny, color: Colors.textMuted, marginTop: 8 },
  section: {
    backgroundColor: Colors.card, borderRadius: Radius.xl, padding: 16,
    borderWidth: 1, borderColor: Colors.glassBorder, marginBottom: 16,
  },
  sectionTitle: { ...Typography.h4, color: Colors.primary, marginBottom: 14 },
  fieldWrap: { marginBottom: 14 },
  label: { ...Typography.captionBold, color: Colors.textSecondary, marginBottom: 8 },
  inputWrap: {
    backgroundColor: Colors.cardDark, borderRadius: Radius.lg,
    paddingHorizontal: 14, paddingVertical: 13,
    borderWidth: 1, borderColor: Colors.glassBorder,
  },
  input: { ...Typography.body, color: Colors.textPrimary },
  optionScroll: { flexGrow: 0, marginTop: 4 },
  optionPill: {
    paddingHorizontal: 14, paddingVertical: 8, borderRadius: Radius.full,
    borderWidth: 1, borderColor: Colors.glassBorder,
    backgroundColor: Colors.cardDark, marginRight: 8,
  },
  optionPillActive: { backgroundColor: Colors.primary + '22', borderColor: Colors.primary },
  optionText: { ...Typography.caption, color: Colors.textSecondary },
  optionTextActive: { ...Typography.captionBold, color: Colors.primary },
  saveBtn: { marginBottom: 20 },
});
