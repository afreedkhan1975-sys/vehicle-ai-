import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, Animated } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import { DIGITAL_TWIN_SYSTEMS } from '../data/mockData';

function SystemNode({ system, delay }: { system: any; delay: number }) {
  const pulse = useRef(new Animated.Value(0.85)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.timing(opacity, { toValue: 1, duration: 600, delay, useNativeDriver: true }).start();
    Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.06, duration: 900 + delay * 0.1, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.94, duration: 900 + delay * 0.1, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const getColor = (h: number) => h >= 85 ? Colors.success : h >= 65 ? Colors.warning : Colors.danger;
  const color = getColor(system.health);

  return (
    <Animated.View style={[styles.systemNode, { opacity, transform: [{ scale: pulse }] }]}>
      <LinearGradient
        colors={[color + '30', color + '10']}
        style={[styles.nodeGrad, { borderColor: color + '55' }]}
      >
        <Text style={styles.nodeIcon}>{system.icon}</Text>
        <View style={[styles.healthDot, { backgroundColor: color }]} />
      </LinearGradient>
      <Text style={styles.nodeLabel}>{system.label}</Text>
      <Text style={[styles.nodeHealth, { color }]}>{system.health}%</Text>
    </Animated.View>
  );
}

import { apiService } from '../services/api';

export default function DigitalTwinScreen({ navigation, route }: any) {
  const [vehicle, setVehicle] = useState<any>(route?.params?.vehicle || null);
  const [loading, setLoading] = useState(!route?.params?.vehicle);

  useEffect(() => {
    if (!route?.params?.vehicle) {
      (async () => {
        try {
          const vehicles = await apiService.getVehicles();
          if (vehicles.length > 0) setVehicle(vehicles[0]);
        } catch {
        } finally {
          setLoading(false);
        }
      })();
    }
  }, [route?.params?.vehicle]);

  const activeVehicle = vehicle || {
    name: 'No Vehicle Registered',
    overallHealth: 100,
    engineHealth: 100,
    batteryHealth: 100,
    brakeHealth: 100,
    tyreHealth: 100,
  };

  const scanAnim = useRef(new Animated.Value(0)).current;
  const rotateAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.timing(scanAnim, { toValue: 1, duration: 2400, useNativeDriver: true })
    ).start();
    Animated.loop(
      Animated.timing(rotateAnim, { toValue: 1, duration: 8000, useNativeDriver: true })
    ).start();
  }, []);

  const scanTranslate = scanAnim.interpolate({ inputRange: [0, 1], outputRange: [-100, 280] });
  const rotate = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: ['0deg', '360deg'] });

  const systems = [
    { id: 'engine', label: 'Engine', icon: '⚙️', health: activeVehicle.engineHealth ?? 90 },
    { id: 'battery', label: 'Battery', icon: '🔋', health: activeVehicle.batteryHealth ?? 90 },
    { id: 'brakes', label: 'Brakes', icon: '🔧', health: activeVehicle.brakeHealth ?? 85 },
    { id: 'tyres', label: 'Tyres', icon: '⚫', health: activeVehicle.tyreHealth ?? 80 },
  ];

  const overall = Math.round(systems.reduce((a, s) => a + s.health, 0) / systems.length);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#050D1A', '#0B1220']} style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Digital Twin</Text>
        <View style={styles.liveChip}>
          <Animated.View style={[styles.liveDot, { opacity: scanAnim.interpolate({ inputRange: [0, 0.5, 1], outputRange: [1, 0.2, 1] }) }]} />
          <Text style={styles.liveText}>LIVE</Text>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Futuristic Car Visualization */}
        <LinearGradient colors={['#050D1A', '#0A1628', '#050D1A']} style={styles.twinStage}>
          {/* Grid lines */}
          <View style={styles.grid}>
            {[...Array(6)].map((_, i) => (
              <View key={i} style={[styles.gridLine, { top: i * 40 }]} />
            ))}
            {[...Array(6)].map((_, i) => (
              <View key={i} style={[styles.gridLineV, { left: i * 55 }]} />
            ))}
          </View>

          {/* Rotating outer ring */}
          <Animated.View style={[styles.outerRing, { transform: [{ rotate }] }]}>
            <LinearGradient colors={[Colors.secondary + '40', 'transparent', Colors.primary + '40']} style={styles.ringGrad} />
          </Animated.View>

          {/* Car */}
          <View style={styles.carWrap}>
            <Text style={styles.carEmoji}>🚗</Text>
            <Text style={styles.carName}>{vehicle?.name}</Text>
            <View style={styles.overallRow}>
              <Text style={styles.overallLabel}>Overall System Health</Text>
              <Text style={[styles.overallVal, { color: overall >= 85 ? Colors.success : Colors.warning }]}>{overall}%</Text>
            </View>
          </View>

          {/* Scan line */}
          <Animated.View style={[styles.scanLine, { transform: [{ translateY: scanTranslate }] }]} />

          {/* Corner brackets */}
          {[
            { top: 10, left: 10, borderTopWidth: 2, borderLeftWidth: 2 },
            { top: 10, right: 10, borderTopWidth: 2, borderRightWidth: 2 },
            { bottom: 10, left: 10, borderBottomWidth: 2, borderLeftWidth: 2 },
            { bottom: 10, right: 10, borderBottomWidth: 2, borderRightWidth: 2 },
          ].map((style, i) => (
            <View key={i} style={[styles.bracket, style]} />
          ))}
        </LinearGradient>

        {/* System Nodes Grid */}
        <View style={styles.nodesSection}>
          <Text style={styles.sectionTitle}>System Monitoring</Text>
          <View style={styles.nodesGrid}>
            {systems.map((system, idx) => (
              <SystemNode key={system.id} system={system} delay={idx * 100} />
            ))}
          </View>
        </View>

        {/* Detailed Table */}
        <View style={[styles.detailCard, { marginBottom: 100 }]}>
          <Text style={styles.sectionTitle}>📊 Detailed Status</Text>
          {systems.map((system) => {
            const color = system.health >= 85 ? Colors.success : system.health >= 65 ? Colors.warning : Colors.danger;
            const status = system.health >= 85 ? 'Excellent' : system.health >= 65 ? 'Fair' : 'Critical';
            return (
              <View key={system.id} style={styles.detailRow}>
                <Text style={styles.detailIcon}>{system.icon}</Text>
                <Text style={styles.detailLabel}>{system.label}</Text>
                <View style={styles.detailBar}>
                  <View style={[styles.detailFill, { width: `${system.health}%` as any, backgroundColor: color }]} />
                </View>
                <Text style={[styles.detailPct, { color }]}>{system.health}%</Text>
                <View style={[styles.statusChip, { backgroundColor: color + '22', borderColor: color + '55' }]}>
                  <Text style={[styles.statusChipText, { color }]}>{status}</Text>
                </View>
              </View>
            );
          })}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#050D1A' },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: 20, paddingTop: 54, paddingBottom: 16,
  },
  backBtn: { width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  title: { ...Typography.h3, color: Colors.textPrimary },
  liveChip: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: Colors.danger + '22', paddingHorizontal: 10, paddingVertical: 4, borderRadius: Radius.full, borderWidth: 1, borderColor: Colors.danger + '55' },
  liveDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.danger },
  liveText: { fontSize: 10, fontWeight: '800', color: Colors.danger, letterSpacing: 1 },
  scroll: {},
  twinStage: { height: 260, overflow: 'hidden', alignItems: 'center', justifyContent: 'center', position: 'relative' },
  grid: { position: 'absolute', width: '100%', height: '100%' },
  gridLine: { position: 'absolute', width: '100%', height: 1, backgroundColor: Colors.secondary + '10' },
  gridLineV: { position: 'absolute', height: '100%', width: 1, backgroundColor: Colors.secondary + '08' },
  outerRing: { position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 1, borderColor: Colors.secondary + '30' },
  ringGrad: { width: '100%', height: '100%', borderRadius: 100 },
  carWrap: { alignItems: 'center', zIndex: 10 },
  carEmoji: { fontSize: 72, textShadowColor: Colors.secondary, textShadowRadius: 20, textShadowOffset: { width: 0, height: 0 } },
  carName: { ...Typography.captionBold, color: Colors.secondary, letterSpacing: 1, marginTop: 4 },
  overallRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6 },
  overallLabel: { ...Typography.tiny, color: Colors.textMuted },
  overallVal: { fontSize: 16, fontWeight: '800' },
  scanLine: { position: 'absolute', width: '100%', height: 2, backgroundColor: Colors.secondary + '60', shadowColor: Colors.secondary, shadowRadius: 8, shadowOpacity: 0.8, shadowOffset: { width: 0, height: 0 } },
  bracket: { position: 'absolute', width: 20, height: 20, borderColor: Colors.secondary + '80' },
  nodesSection: { paddingHorizontal: 20, paddingTop: 20 },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 14 },
  nodesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  systemNode: { width: '22%', alignItems: 'center' },
  nodeGrad: { width: 58, height: 58, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginBottom: 6, position: 'relative' },
  nodeIcon: { fontSize: 26 },
  healthDot: { position: 'absolute', top: 4, right: 4, width: 8, height: 8, borderRadius: 4 },
  nodeLabel: { ...Typography.tiny, color: Colors.textSecondary, textAlign: 'center', fontWeight: '600' },
  nodeHealth: { fontSize: 11, fontWeight: '800', marginTop: 2 },
  detailCard: { margin: 20, backgroundColor: Colors.card, borderRadius: Radius.xl, padding: 16, borderWidth: 1, borderColor: Colors.glassBorder },
  detailRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12 },
  detailIcon: { fontSize: 18, width: 28 },
  detailLabel: { width: 90, ...Typography.caption, color: Colors.textSecondary },
  detailBar: { flex: 1, height: 4, backgroundColor: Colors.cardLight, borderRadius: 2, overflow: 'hidden', marginHorizontal: 8 },
  detailFill: { height: 4, borderRadius: 2 },
  detailPct: { width: 32, ...Typography.tiny, fontWeight: '700', textAlign: 'right' },
  statusChip: { marginLeft: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: Radius.full, borderWidth: 1 },
  statusChipText: { fontSize: 9, fontWeight: '700' },
});
