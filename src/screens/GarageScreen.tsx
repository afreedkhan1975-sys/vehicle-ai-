import React, { useState, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar,
  ActivityIndicator, Alert, RefreshControl, TextInput, Platform,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import VehicleCard from '../components/VehicleCard';
import { useCockpitLayout } from '../components/CockpitShell';
import { apiService } from '../services/api';
import { useSafeTop } from '../utils/layout';

type FilterChip = 'All' | 'Electric' | 'Fuel' | 'Attention';

export default function GarageScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const { isWide, containerMaxWidth } = useCockpitLayout();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<FilterChip>('All');

  const loadVehicles = useCallback(async (isRefresh = false) => {
    try {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      const data = await apiService.getVehicles();
      setVehicles(data || []);
    } catch (error) {
      console.error('Failed to load vehicles from API', error);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      loadVehicles();
    }, [loadVehicles])
  );

  const handleDelete = (vehicle: any) => {
    const vId = vehicle._id || vehicle.id;
    const executeDelete = async () => {
      try {
        await apiService.deleteVehicle(vId);
        loadVehicles();
      } catch {
        if (Platform.OS === 'web') window.alert('Failed to delete vehicle. Please try again.');
        else Alert.alert('Error', 'Failed to delete vehicle. Please try again.');
      }
    };

    const msg = `Are you sure you want to remove "${vehicle.name || vehicle.brand + ' ' + vehicle.model}" from your garage?`;
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete Vehicle\n\n${msg}`)) executeDelete();
    } else {
      Alert.alert('Delete Vehicle', msg, [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete', style: 'destructive', onPress: executeDelete },
      ]);
    }
  };

  const avgHealth = vehicles.length
    ? Math.round(vehicles.reduce((acc, v) => acc + (v.overallHealth || 85), 0) / vehicles.length)
    : 0;
  const totalKm = vehicles.reduce((acc, v) => acc + (v.mileage || 0), 0);
  const formattedKm = totalKm > 1000 ? `${(totalKm / 1000).toFixed(1)}K` : `${totalKm}`;
  const readyCount = vehicles.filter((v) => (v.overallHealth || 85) >= 75).length;

  const filteredVehicles = vehicles.filter((v) => {
    const fuel = String(v.fuelType || '').toLowerCase();
    if (activeFilter === 'Electric' && !fuel.includes('electric')) return false;
    if (activeFilter === 'Fuel' && fuel.includes('electric')) return false;
    if (activeFilter === 'Attention' && (v.overallHealth || 85) >= 80 && v.status === 'Ready') return false;

    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase().trim();
    return (
      v.name?.toLowerCase().includes(q) ||
      v.brand?.toLowerCase().includes(q) ||
      v.model?.toLowerCase().includes(q) ||
      v.plateNumber?.toLowerCase().includes(q)
    );
  });

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />
      <View pointerEvents="none" style={styles.ambientGlow} />

      <View style={[styles.header, { paddingTop: safeTop, maxWidth: containerMaxWidth, alignSelf: 'center', width: '100%' }]}>
        <View style={styles.headerRow}>
          <View>
            <Text style={styles.eyebrow}>FLEET HANGAR & TELEMETRY</Text>
            <Text style={styles.title}>Vehicle Garage</Text>
            <Text style={styles.subtitle}>
              {vehicles.length} vehicle{vehicles.length === 1 ? '' : 's'} in active telemetry
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => navigation.navigate('AddVehicle')}
            activeOpacity={0.85}
            style={styles.addBtnShadow}
          >
            <LinearGradient colors={['#0EA5E9', '#2563EB']} style={styles.addBtn}>
              <Ionicons name="add" size={18} color="#FFFFFF" />
              <Text style={styles.addBtnText}>Add Vehicle</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Search & Interactive Filter Ribbon */}
        {vehicles.length > 0 && (
          <>
            <View style={styles.searchBarWrap}>
              <Ionicons name="search-outline" size={18} color="#64748B" style={styles.searchIcon} />
              <TextInput
                style={styles.searchInput}
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder="Search by name, brand, model, plate…"
                placeholderTextColor="#64748B"
              />
              {!!searchQuery && (
                <TouchableOpacity onPress={() => setSearchQuery('')}>
                  <Ionicons name="close-circle" size={18} color="#94A3B8" />
                </TouchableOpacity>
              )}
            </View>

            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
              {(
                [
                  { id: 'All', label: 'All Fleet' },
                  { id: 'Electric', label: 'Electric EV' },
                  { id: 'Fuel', label: 'Fuel / Hybrid' },
                  { id: 'Attention', label: 'Service Attention' },
                ] as Array<{ id: FilterChip; label: string }>
              ).map((chip) => {
                const active = activeFilter === chip.id;
                return (
                  <TouchableOpacity
                    key={chip.id}
                    onPress={() => setActiveFilter(chip.id)}
                    style={[styles.filterChip, active && styles.filterChipActive]}
                    activeOpacity={0.85}
                  >
                    <Text style={[styles.filterChipText, active && styles.filterChipTextActive]}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </>
        )}

        {/* Fleet KPI Summary Ribbon */}
        <View style={styles.statsRow}>
          <View style={styles.statItem}>
            <Ionicons name="shield-checkmark-outline" size={19} color="#10B981" />
            <Text style={[styles.statValue, { color: '#34D399' }]}>{avgHealth}%</Text>
            <Text style={styles.statLabel}>Avg Health</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="speedometer-outline" size={19} color="#818CF8" />
            <Text style={[styles.statValue, { color: '#A5B4FC' }]}>{formattedKm} km</Text>
            <Text style={styles.statLabel}>Total Odometer</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statItem}>
            <Ionicons name="checkmark-done-circle-outline" size={19} color="#38BDF8" />
            <Text style={[styles.statValue, { color: '#38BDF8' }]}>
              {readyCount} / {vehicles.length}
            </Text>
            <Text style={styles.statLabel}>Trip Ready</Text>
          </View>
        </View>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color="#38BDF8" />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[styles.scroll, { maxWidth: containerMaxWidth }]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => loadVehicles(true)} tintColor="#38BDF8" />
          }
        >
          <View style={isWide ? styles.cardsGrid : undefined}>
            {filteredVehicles.map((vehicle) => (
              <View key={vehicle._id || vehicle.id} style={isWide ? styles.cardCol : undefined}>
                <VehicleCard
                  vehicle={vehicle}
                  onView={() => navigation.navigate('VehicleDetail', { vehicle })}
                  onEdit={() => navigation.navigate('AddVehicle', { vehicle })}
                  onDelete={() => handleDelete(vehicle)}
                />
              </View>
            ))}
          </View>

          {filteredVehicles.length === 0 && (
            <View style={styles.emptyFilterBox}>
              <Ionicons name="search-outline" size={28} color="#64748B" />
              <Text style={styles.emptyFilterText}>No vehicles matched this filter or search query.</Text>
            </View>
          )}

          {/* Add Vehicle CTA */}
          <TouchableOpacity
            style={styles.addCta}
            onPress={() => navigation.navigate('AddVehicle')}
            activeOpacity={0.85}
          >
            <View style={styles.addCtaContent}>
              <View style={styles.addCtaIconWrap}>
                <Ionicons name="add-circle-outline" size={32} color="#38BDF8" />
              </View>
              <Text style={styles.addCtaText}>Connect New Vehicle</Text>
              <Text style={styles.addCtaDesc}>Register telematics, OBD-II data & AI digital twin</Text>
            </View>
          </TouchableOpacity>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#050811',
  },
  ambientGlow: {
    position: 'absolute',
    width: 400,
    height: 400,
    borderRadius: 200,
    backgroundColor: 'rgba(14, 165, 233, 0.09)',
    top: -160,
    right: -120,
  },
  header: {
    paddingHorizontal: 18,
    paddingBottom: 12,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#38BDF8',
    marginBottom: 3,
  },
  title: {
    fontSize: 25,
    fontWeight: '900',
    color: '#F8FAFC',
    letterSpacing: -0.5,
  },
  subtitle: {
    fontSize: 12.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  addBtnShadow: {
    borderRadius: 12,
    overflow: 'hidden',
  },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    gap: 5,
  },
  addBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13,
  },
  searchBarWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0D1526',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    marginBottom: 10,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 14,
    color: '#F8FAFC',
    outlineStyle: 'none',
  } as any,
  filterRow: {
    gap: 8,
    marginBottom: 12,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: '#0B1221',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  filterChipActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.16)',
    borderColor: '#38BDF8',
  },
  filterChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#94A3B8',
  },
  filterChipTextActive: {
    color: '#38BDF8',
  },
  statsRow: {
    flexDirection: 'row',
    backgroundColor: '#0D1526',
    borderRadius: 16,
    padding: 13,
    justifyContent: 'space-around',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
  },
  statItem: {
    alignItems: 'center',
  },
  statValue: {
    fontSize: 16,
    fontWeight: '900',
    marginVertical: 2,
  },
  statLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
  scroll: {
    paddingHorizontal: 18,
    paddingTop: 8,
    paddingBottom: 40,
    alignSelf: 'center',
    width: '100%',
  },
  cardsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
  },
  cardCol: {
    width: '48.8%',
  },
  emptyFilterBox: {
    padding: 28,
    alignItems: 'center',
    backgroundColor: '#0D1526',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    marginBottom: 16,
    gap: 8,
  },
  emptyFilterText: {
    fontSize: 13,
    color: '#94A3B8',
    fontWeight: '600',
  },
  addCta: {
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    borderStyle: 'dashed',
    padding: 22,
    alignItems: 'center',
    marginBottom: 20,
    backgroundColor: 'rgba(14, 165, 233, 0.06)',
  },
  addCtaContent: {
    alignItems: 'center',
  },
  addCtaIconWrap: {
    marginBottom: 8,
  },
  addCtaText: {
    fontSize: 15,
    fontWeight: '800',
    color: '#38BDF8',
  },
  addCtaDesc: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 3,
  },
});
