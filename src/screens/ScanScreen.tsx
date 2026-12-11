import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
  StatusBar,
  Platform,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

export default function ScanScreen({ navigation, route }: any) {
  const safeTop = useSafeTop(8);
  const preselectedVehicle = route?.params?.vehicle || null;
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedVehicle, setSelectedVehicle] = useState<any>(preselectedVehicle);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const list = await apiService.getVehicles();
        setVehicles(list || []);
        if (!preselectedVehicle && list?.length > 0) {
          setSelectedVehicle(list[0]);
        }
      } catch {
        // Proceed even if fleet list fails to load
      }
    })();
  }, [preselectedVehicle]);

  const startTelemetryScan = (source: 'video' | 'telemetry', videoUri?: string) => {
    navigation.navigate('ScanLoading', {
      vehicleId: selectedVehicle?._id || selectedVehicle?.id,
      vehicleName: selectedVehicle?.name || (selectedVehicle ? `${selectedVehicle.brand} ${selectedVehicle.model}` : 'Fleet Vehicle'),
      model: selectedVehicle?.model,
      year: selectedVehicle?.year,
      fuelType: selectedVehicle?.fuelType,
      scanSource: source,
      videoUri,
    });
  };

  const recordVideo = async () => {
    if (Platform.OS === 'web') {
      startTelemetryScan('telemetry');
      return;
    }

    try {
      setLoading(true);
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission required', 'Camera access is needed to record an engine/body scan.');
        setLoading(false);
        return;
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ['videos'],
        videoMaxDuration: 30,
        quality: 1,
      });

      if (!result.canceled && result.assets?.length > 0) {
        startTelemetryScan('video', result.assets[0].uri);
      }
    } catch (error: any) {
      Alert.alert('Scan Error', error?.message || 'Could not launch camera.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.title}>AI Vehicle Scanner</Text>
          <Text style={styles.subtitle}>Scan vehicle engine & telemetry for diagnostics</Text>
        </View>
        <TouchableOpacity style={styles.historyBtn} onPress={() => navigation.navigate('History')}>
          <Ionicons name="time-outline" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {vehicles.length > 0 && (
          <GlassCard style={styles.vehicleSelectCard} padding={14}>
            <Text style={styles.selectLabel}>TARGET VEHICLE</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chipRow}>
              {vehicles.map((v) => {
                const isSelected = (selectedVehicle?._id || selectedVehicle?.id) === (v._id || v.id);
                return (
                  <TouchableOpacity
                    key={v._id || v.id}
                    style={[styles.chip, isSelected && styles.chipActive]}
                    onPress={() => setSelectedVehicle(v)}
                  >
                    <Ionicons name="car-sport-outline" size={14} color={isSelected ? '#FFFFFF' : '#0284C7'} />
                    <Text style={[styles.chipText, isSelected && styles.chipTextActive]}>
                      {v.name || `${v.brand} ${v.model}`}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </GlassCard>
        )}

        <GlassCard style={styles.scanCard} padding={24}>
          <View style={styles.cameraCircle}>
            <Ionicons name="videocam-outline" size={48} color="#38BDF8" />
          </View>

          <Text style={styles.cardTitle}>Video & Acoustic Telemetry Scan</Text>
          <Text style={styles.cardDesc}>
            {Platform.OS === 'web'
              ? 'Run a live AI telemetry diagnostic scan on your selected vehicle or enter custom specs.'
              : 'Record a 15-second video of your vehicle engine compartment or run a live telemetry scan.'}
          </Text>

          <TouchableOpacity style={styles.startBtn} onPress={recordVideo} disabled={loading} activeOpacity={0.85}>
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <>
                <Ionicons name={Platform.OS === 'web' ? 'pulse-outline' : 'camera-outline'} size={20} color="#FFFFFF" />
                <Text style={styles.startBtnText}>
                  {Platform.OS === 'web' ? 'Run Live AI Telemetry Scan' : 'Record Video & Scan'}
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => startTelemetryScan('telemetry')}
            disabled={loading}
            activeOpacity={0.8}
          >
            <Ionicons name="hardware-chip-outline" size={17} color="#38BDF8" />
            <Text style={styles.secondaryBtnText}>Quick OBD-II / Telemetry Check</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.manualLink}
            onPress={() => navigation.navigate('Form')}
          >
            <Text style={styles.manualLinkText}>Or enter custom vehicle details manually →</Text>
          </TouchableOpacity>
        </GlassCard>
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
  historyBtn: {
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
  content: {
    padding: 20,
    alignItems: 'center',
    maxWidth: 480,
    width: '100%',
    alignSelf: 'center',
  },
  vehicleSelectCard: {
    width: '100%',
    marginBottom: 14,
  },
  selectLabel: {
    fontSize: 10,
    fontWeight: '700',
    color: '#64748B',
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  chipRow: {
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  chipActive: {
    backgroundColor: '#0284C7',
    borderColor: '#0284C7',
  },
  chipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#38BDF8',
  },
  chipTextActive: {
    color: '#FFFFFF',
  },
  scanCard: {
    alignItems: 'center',
    width: '100%',
  },
  cameraCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 2,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    marginBottom: 16,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 6,
    textAlign: 'center',
  },
  cardDesc: {
    fontSize: 13,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 20,
    marginBottom: 22,
  },
  startBtn: {
    width: '100%',
    backgroundColor: '#0284C7',
    paddingVertical: 14,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 10,
  },
  startBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryBtn: {
    width: '100%',
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
    paddingVertical: 12,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  secondaryBtnText: {
    color: '#38BDF8',
    fontSize: 13,
    fontWeight: '700',
  },
  manualLink: {
    marginTop: 14,
    paddingVertical: 6,
  },
  manualLinkText: {
    fontSize: 12,
    color: '#64748B',
    fontWeight: '600',
  },
});
