import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Alert,
  StatusBar,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { useSafeTop } from '../utils/layout';

export default function VehicleFormScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [vehicleName, setVehicleName] = useState('');
  const [model, setModel] = useState('');
  const [year, setYear] = useState('');
  const [fuelType, setFuelType] = useState('');

  const startScan = () => {
    if (!vehicleName.trim() || !model.trim() || !year.trim() || !fuelType.trim()) {
      if (Platform.OS === 'web') window.alert('Missing Details\n\nPlease fill all fields.');
      else Alert.alert('Missing Details', 'Please fill all fields.');
      return;
    }

    navigation.navigate('ScanLoading', {
      vehicleName: vehicleName.trim(),
      model: model.trim(),
      year: parseInt(year, 10) || new Date().getFullYear(),
      fuelType: fuelType.trim(),
      scanSource: 'manual',
    });
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>Smart Vehicle Scan</Text>
          <Text style={styles.subtitle}>Enter vehicle details for AI analysis</Text>
        </View>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scroll}>
        <GlassCard style={styles.card} padding={18}>
          <Text style={styles.label}>Vehicle Name</Text>
          <View style={styles.inputBox}>
            <Ionicons name="car-sport-outline" size={18} color="#38BDF8" />
            <TextInput
              placeholder="e.g. BMW"
              placeholderTextColor="#64748B"
              style={styles.input}
              value={vehicleName}
              onChangeText={setVehicleName}
            />
          </View>

          <Text style={styles.label}>Vehicle Model</Text>
          <View style={styles.inputBox}>
            <Ionicons name="hardware-chip-outline" size={18} color="#10B981" />
            <TextInput
              placeholder="e.g. M4 Competition"
              placeholderTextColor="#64748B"
              style={styles.input}
              value={model}
              onChangeText={setModel}
            />
          </View>

          <Text style={styles.label}>Manufacturing Year</Text>
          <View style={styles.inputBox}>
            <Ionicons name="calendar-outline" size={18} color="#6366F1" />
            <TextInput
              placeholder="e.g. 2024"
              placeholderTextColor="#64748B"
              style={styles.input}
              keyboardType="numeric"
              value={year}
              onChangeText={(t) => setYear(t.replace(/[^0-9]/g, ''))}
            />
          </View>

          <Text style={styles.label}>Fuel Type</Text>
          <View style={styles.inputBox}>
            <Ionicons name="flash-outline" size={18} color="#F59E0B" />
            <TextInput
              placeholder="Petrol / Diesel / Electric"
              placeholderTextColor="#64748B"
              style={styles.input}
              value={fuelType}
              onChangeText={setFuelType}
            />
          </View>
        </GlassCard>

        <TouchableOpacity style={styles.scanButton} onPress={startScan} activeOpacity={0.85}>
          <Ionicons name="scan" size={20} color="#FFFFFF" />
          <Text style={styles.scanText}>Start AI Scan</Text>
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
    padding: 20,
    maxWidth: 520,
    width: '100%',
    alignSelf: 'center',
  },
  card: {
    marginBottom: 16,
  },
  label: {
    color: '#CBD5E1',
    marginBottom: 6,
    marginTop: 10,
    fontSize: 12,
    fontWeight: '700',
  },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#050811',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    color: '#F8FAFC',
    marginLeft: 10,
    fontSize: 14,
  },
  scanButton: {
    backgroundColor: '#0284C7',
    borderRadius: 12,
    paddingVertical: 14,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  scanText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
