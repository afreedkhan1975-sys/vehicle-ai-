import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ActivityIndicator, StatusBar } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { apiService } from '../services/api';

export default function ScanLoadingScreen({ navigation, route }: any) {
  const [step, setStep] = useState(1);
  const scanParams = route?.params || {};

  useEffect(() => {
    let active = true;
    const timer1 = setTimeout(() => active && setStep(2), 700);
    const timer2 = setTimeout(() => active && setStep(3), 1400);

    (async () => {
      try {
        const [report] = await Promise.all([
          apiService.createScan({
            vehicleId: scanParams.vehicleId,
            vehicleName: scanParams.vehicleName,
            model: scanParams.model,
            year: scanParams.year,
            fuelType: scanParams.fuelType,
            scanSource: scanParams.scanSource || 'telemetry',
          }),
          new Promise((resolve) => setTimeout(resolve, 2100)),
        ]);

        if (active) {
          navigation.replace('Result', { scanId: report?._id, report });
        }
      } catch (err: any) {
        if (active) {
          navigation.replace('Result', {
            report: {
              errorMessage: err?.response?.data?.message || 'Unable to save diagnostic scan to server.',
              vehicleName: scanParams.vehicleName,
            },
          });
        }
      }
    })();

    return () => {
      active = false;
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [navigation]);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <GlassCard style={styles.card} padding={24}>
        <ActivityIndicator size="large" color="#38BDF8" style={{ marginBottom: 20 }} />
        <Text style={styles.title}>Processing Telematics Scan</Text>
        <Text style={styles.subtitle}>
          Analyzing {scanParams.vehicleName || 'vehicle'} waveforms & live telemetry
        </Text>

        <View style={styles.stepList}>
          <View style={styles.stepRow}>
            <Ionicons name={step >= 1 ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={step >= 1 ? '#10B981' : '#CBD5E1'} />
            <Text style={[styles.stepText, step >= 1 && styles.stepTextActive]}>Engine Sound Waveform Analysis</Text>
          </View>
          <View style={styles.stepRow}>
            <Ionicons name={step >= 2 ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={step >= 2 ? '#10B981' : '#CBD5E1'} />
            <Text style={[styles.stepText, step >= 2 && styles.stepTextActive]}>Battery & Alternator Signal Check</Text>
          </View>
          <View style={styles.stepRow}>
            <Ionicons name={step >= 3 ? 'checkmark-circle' : 'ellipse-outline'} size={18} color={step >= 3 ? '#10B981' : '#CBD5E1'} />
            <Text style={[styles.stepText, step >= 3 && styles.stepTextActive]}>AI Fault Risk Matrix Prediction</Text>
          </View>
        </View>
      </GlassCard>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
  },
  card: {
    alignItems: 'center',
    maxWidth: 440,
    width: '100%',
  },
  title: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    marginBottom: 20,
  },
  stepList: {
    width: '100%',
    gap: 12,
  },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  stepText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  stepTextActive: {
    color: '#F8FAFC',
    fontWeight: '600',
  },
});
