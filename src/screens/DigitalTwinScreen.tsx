import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput,
  StatusBar, Animated, Platform, Image, Alert, ActivityIndicator,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import InteractiveCarMesh from '../components/InteractiveCarMesh';
import LiveTelemetryStrip from '../components/LiveTelemetryStrip';
import RemoteCommandConsole from '../components/RemoteCommandConsole';
import { useCockpitLayout } from '../components/CockpitShell';
import { apiService } from '../services/api';
import {
  BluetoothConnectionState,
  BluetoothDeviceEntry,
  ObdPidTelemetry,
  checkBluetoothAvailability,
  connectKnownBluetoothDevice,
  disconnectBluetoothObd,
  isWebBluetoothSupported,
  isWebSerialSupported,
  listPermittedBluetoothDevices,
  pairSerialObdDevice,
  refreshLiveBluetoothTelemetry,
  scanAndPairBluetoothDevice,
} from '../services/bluetoothObd';
import { useSafeTop } from '../utils/layout';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function SystemNode({ system, delay }: { system: any; delay: number }) {
  const pulse = useRef(new Animated.Value(0.95)).current;
  const opacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    const fadeAnim = Animated.timing(opacity, { toValue: 1, duration: 500, delay, useNativeDriver: true });
    const loopAnim = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1.05, duration: 900 + delay * 0.1, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.95, duration: 900 + delay * 0.1, useNativeDriver: true }),
      ])
    );
    fadeAnim.start();
    loopAnim.start();

    return () => {
      fadeAnim.stop();
      loopAnim.stop();
    };
  }, [delay, opacity, pulse]);

  const color = system.health >= 85 ? '#10B981' : system.health >= 65 ? '#F59E0B' : '#EF4444';

  return (
    <Animated.View style={[styles.systemNode, { opacity, transform: [{ scale: pulse }] }]}>
      <View style={[styles.nodeGrad, { borderColor: color }]}>
        <Ionicons name={system.icon} size={20} color={color} />
        <View style={[styles.healthDot, { backgroundColor: color }]} />
      </View>
      <Text style={styles.nodeLabel}>{system.label}</Text>
      <Text style={[styles.nodeHealth, { color }]}>{system.health}%</Text>
    </Animated.View>
  );
}

export default function DigitalTwinScreen({ navigation, route }: any) {
  const safeTop = useSafeTop(8);
  const { containerMaxWidth } = useCockpitLayout();
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [vehicle, setVehicle] = useState<any>(route?.params?.vehicle || null);
  const [loadingVehicles, setLoadingVehicles] = useState(true);
  const [syncingObd, setSyncingObd] = useState(false);

  // Real Bluetooth hardware state (no static/demo devices)
  const [btAvailable, setBtAvailable] = useState<boolean | null>(null);
  const [btRadioNote, setBtRadioNote] = useState<string>('Checking Bluetooth radio…');
  const [btState, setBtState] = useState<BluetoothConnectionState>('disconnected');
  const [btDevice, setBtDevice] = useState<BluetoothDeviceEntry | null>(null);
  const [knownDevices, setKnownDevices] = useState<BluetoothDeviceEntry[]>([]);
  const [loadingDevices, setLoadingDevices] = useState(false);
  const [refreshingPids, setRefreshingPids] = useState(false);
  const [pidTelemetry, setPidTelemetry] = useState<ObdPidTelemetry | null>(null);
  const [btNameFilter, setBtNameFilter] = useState<string>('');
  const [btNotice, setBtNotice] = useState<string>('');
  const [btNoticeError, setBtNoticeError] = useState<boolean>(false);
  const [lastReport, setLastReport] = useState<any>(null);

  const btDeviceRef = useRef<BluetoothDeviceEntry | null>(null);
  const inspectedDevicesRef = useRef<Record<string, BluetoothDeviceEntry>>({});
  useEffect(() => {
    btDeviceRef.current = btDevice;
  }, [btDevice]);

  // Disconnect active hardware only on screen unmount (never on state change)
  useEffect(() => {
    return () => {
      if (btDeviceRef.current) {
        disconnectBluetoothObd(btDeviceRef.current);
      }
    };
  }, []);

  const showAlert = (title: string, msg: string) => {
    if (Platform.OS === 'web') window.alert(`${title}\n\n${msg}`);
    else Alert.alert(title, msg);
  };

  const rememberInspectedDevice = useCallback((entry?: BluetoothDeviceEntry) => {
    if (!entry) return;
    inspectedDevicesRef.current[entry.id] = entry;
  }, []);

  const refreshBluetoothInventory = useCallback(async () => {
    setLoadingDevices(true);
    try {
      const [avail, devices] = await Promise.all([
        checkBluetoothAvailability(),
        listPermittedBluetoothDevices(),
      ]);
      setBtAvailable(avail.available);
      setBtRadioNote(avail.reason || '');
      const merged = new Map<string, BluetoothDeviceEntry>();
      for (const d of devices) {
        const cached = inspectedDevicesRef.current[d.id];
        merged.set(d.id, cached ? { ...d, ...cached, connected: d.connected || cached.connected } : d);
      }
      for (const cached of Object.values(inspectedDevicesRef.current)) {
        if (!merged.has(cached.id)) merged.set(cached.id, cached);
      }
      setKnownDevices(Array.from(merged.values()));
    } finally {
      setLoadingDevices(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const list = await apiService.getVehicles();
          if (!active) return;
          setVehicles(list || []);
          if (!route?.params?.vehicle && list?.length > 0) {
            setVehicle((prev: any) => {
              if (!prev) return list[0];
              const match = list.find((v: any) => (v._id || v.id) === (prev._id || prev.id));
              return match || list[0];
            });
          }
        } catch {
          if (active) setVehicles([]);
        } finally {
          if (active) setLoadingVehicles(false);
        }
      })();

      refreshBluetoothInventory();
      return () => {
        active = false;
      };
    }, [route?.params?.vehicle, refreshBluetoothInventory])
  );

  const handleHardwareDisconnected = useCallback(() => {
    setBtState('disconnected');
    setBtDevice(null);
    setPidTelemetry(null);
    setBtNotice('Bluetooth device disconnected.');
    setBtNoticeError(false);
    refreshBluetoothInventory();
  }, [refreshBluetoothInventory]);

  const handleScanAndPairBle = async (includeUnnamed = false) => {
    setBtState('scanning');
    setBtNotice(
      btNameFilter.trim()
        ? `Scanning Bluetooth devices matching "${btNameFilter.trim()}"…`
        : includeUnnamed
        ? 'Scanning all nearby Bluetooth signals (including unnamed beacons)…'
        : 'Scanning named Bluetooth & OBD-II devices (hiding unnamed beacons)…'
    );
    setBtNoticeError(false);

    const result = await scanAndPairBluetoothDevice(handleHardwareDisconnected, {
      includeUnnamed,
      nameFilter: btNameFilter,
    });

    if (result.device) {
      rememberInspectedDevice(result.device);
    }

    if (result.status === 'connected' && result.device) {
      setBtDevice(result.device);
      setBtState('connected');
      setPidTelemetry(result.telemetry || null);
      setBtNotice(result.message);
      setBtNoticeError(false);
      await refreshBluetoothInventory();
      return;
    }

    setBtState(btDeviceRef.current ? 'connected' : 'disconnected');
    setBtNotice(result.message);
    setBtNoticeError(result.status === 'incompatible' || result.status === 'error' || result.status === 'permission_denied');
    await refreshBluetoothInventory();

    if (result.status === 'incompatible') {
      showAlert('Not a Compatible Device', result.message);
    } else if (result.status !== 'cancelled' && result.status !== 'connected') {
      showAlert('Bluetooth Scanner', result.message);
    }
  };

  const handlePairSerialObd = async () => {
    setBtState('scanning');
    setBtNotice('Select your paired Bluetooth SPP / Serial COM port…');
    setBtNoticeError(false);

    const result = await pairSerialObdDevice();
    if (result.device) {
      rememberInspectedDevice(result.device);
    }

    if (result.status === 'connected' && result.device) {
      setBtDevice(result.device);
      setBtState('connected');
      setPidTelemetry(result.telemetry || null);
      setBtNotice(result.message);
      setBtNoticeError(false);
      await refreshBluetoothInventory();
      return;
    }

    setBtState(btDeviceRef.current ? 'connected' : 'disconnected');
    setBtNotice(result.message);
    setBtNoticeError(result.status === 'incompatible' || result.status === 'error');
    await refreshBluetoothInventory();

    if (result.status === 'incompatible') {
      showAlert('Not a Compatible Device', result.message);
    } else if (result.status !== 'cancelled') {
      showAlert('Classic BT / Serial OBD', result.message);
    }
  };

  const handleConnectKnownDevice = async (entry: BluetoothDeviceEntry) => {
    setBtState('connecting');
    setBtNotice(`Checking ${entry.name}…`);
    setBtNoticeError(false);

    if (btDeviceRef.current && btDeviceRef.current.id !== entry.id) {
      await disconnectBluetoothObd(btDeviceRef.current);
    }

    const result = await connectKnownBluetoothDevice(entry, handleHardwareDisconnected);
    if (result.device) {
      rememberInspectedDevice(result.device);
    }

    if (result.status === 'connected' && result.device) {
      setBtDevice(result.device);
      setBtState('connected');
      setPidTelemetry(result.telemetry || null);
      setBtNotice(result.message);
      setBtNoticeError(false);
      await refreshBluetoothInventory();
      return;
    }

    setBtDevice(null);
    setBtState('disconnected');
    setPidTelemetry(null);
    setBtNotice(result.message);
    setBtNoticeError(true);
    await refreshBluetoothInventory();

    if (result.status === 'incompatible') {
      showAlert('Not a Compatible Device', result.message);
    } else {
      showAlert('Bluetooth Connection', result.message);
    }
  };

  const handleRefreshTelemetry = async () => {
    if (!btDevice) return;
    setRefreshingPids(true);
    try {
      const { device: updated, telemetry } = await refreshLiveBluetoothTelemetry(btDevice);
      if (updated) setBtDevice(updated);
      setPidTelemetry(telemetry);
      setBtNotice(
        telemetry.hasLiveObdStream
          ? `Refreshed live OBD-II PIDs from ${btDevice.name}.`
          : `Refreshed GATT services on ${btDevice.name} (no active ELM327 OBD stream detected).`
      );
      setBtNoticeError(false);
    } catch {
      setBtNotice(`Could not read updated telemetry from ${btDevice.name}.`);
      setBtNoticeError(true);
    } finally {
      setRefreshingPids(false);
    }
  };

  const handleDisconnectBt = async () => {
    await disconnectBluetoothObd(btDeviceRef.current);
    setBtDevice(null);
    setBtState('disconnected');
    setPidTelemetry(null);
    setBtNotice('Bluetooth device disconnected.');
    setBtNoticeError(false);
    await refreshBluetoothInventory();
  };

  const handleSyncObd = async () => {
    if (!vehicle) {
      showAlert('No Vehicle Selected', 'Add or select a fleet vehicle first before running a telemetry scan.');
      return;
    }

    setSyncingObd(true);
    try {
      let liveTelemetry = pidTelemetry;
      const connectedDevice = btDeviceRef.current;

      if (connectedDevice) {
        const refreshed = await refreshLiveBluetoothTelemetry(connectedDevice);
        liveTelemetry = refreshed.telemetry;
        setPidTelemetry(liveTelemetry);
        if (refreshed.device) setBtDevice(refreshed.device);
      }

      const derivedBattery =
        connectedDevice?.batteryLevel != null
          ? connectedDevice.batteryLevel
          : vehicle.batteryHealth;

      const obdSnapshot: Record<string, number> = {
        engineHealth: Number(vehicle.engineHealth ?? 90),
        batteryHealth: Number(derivedBattery ?? 90),
        brakeHealth: Number(vehicle.brakeHealth ?? 88),
        tyreHealth: Number(vehicle.tyreHealth ?? 85),
        odometerKm: Number(vehicle.mileage ?? 0),
      };

      if (liveTelemetry?.dtcCount != null && liveTelemetry.dtcCount > 0) {
        obdSnapshot.engineHealth = Math.max(45, obdSnapshot.engineHealth - liveTelemetry.dtcCount * 10);
      }

      const targetId = vehicle._id || vehicle.id;
      const report = await apiService.createScan({
        vehicleId: targetId,
        vehicleName: vehicle.name || `${vehicle.brand} ${vehicle.model}`,
        model: vehicle.model,
        year: vehicle.year,
        fuelType: vehicle.fuelType,
        scanSource: connectedDevice
          ? connectedDevice.transport === 'bt-serial'
            ? 'obd-ii'
            : 'bluetooth-ble'
          : 'telemetry',
        obdSnapshot,
        updateVehicleTelemetry: !!targetId,
      });

      setLastReport(report);
      const updated = {
        ...vehicle,
        ...obdSnapshot,
        overallHealth: report.score,
      };
      setVehicle(updated);
      setVehicles((prev) => prev.map((v) => ((v._id || v.id) === (updated._id || updated.id) ? updated : v)));

      showAlert(
        connectedDevice ? 'Bluetooth Telemetry Synced' : 'Vehicle Scan Saved',
        connectedDevice
          ? `Synced telemetry with ${connectedDevice.name}. Vehicle Health: ${report.score}% (${report.status}).`
          : `Saved diagnostic telemetry for ${updated.name}. Health: ${report.score}% (${report.status}).`
      );
    } catch {
      showAlert('Sync Failed', 'Unable to save diagnostic scan right now.');
    } finally {
      setSyncingObd(false);
    }
  };

  const isConnected = btState === 'connected' && !!btDevice;
  const webBtSupported = isWebBluetoothSupported();
  const webSerialSupported = isWebSerialSupported();

  const systems: Array<{ id: string; label: string; icon: IconName; health: number }> = vehicle
    ? [
        { id: 'engine', label: 'Powertrain', icon: 'hardware-chip-outline', health: Number(vehicle.engineHealth ?? 0) },
        { id: 'battery', label: 'Battery Unit', icon: 'battery-charging-outline', health: Number(vehicle.batteryHealth ?? 0) },
        { id: 'brakes', label: 'Brake System', icon: 'disc-outline', health: Number(vehicle.brakeHealth ?? 0) },
        { id: 'tyres', label: 'Tyre Tread', icon: 'aperture-outline', health: Number(vehicle.tyreHealth ?? 0) },
      ]
    : [];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      <View style={[styles.header, { paddingTop: safeTop }]}>
        <View style={[styles.headerInner, { maxWidth: containerMaxWidth }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.title}>Live Digital Twin</Text>
            <Text style={styles.subtitle}>
              {vehicle
                ? vehicle.name || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim()
                : loadingVehicles
                ? 'Loading vehicle telemetry…'
                : 'No vehicle selected'}
            </Text>
          </View>
          <View style={[styles.liveTag, !isConnected && styles.liveTagIdle]}>
            <View style={[styles.liveDot, !isConnected && styles.liveDotIdle]} />
            <Text style={[styles.liveText, !isConnected && styles.liveTextIdle]}>
              {isConnected ? 'BT LINKED' : 'NO BT LINK'}
            </Text>
          </View>
        </View>
      </View>

      <ScrollView contentContainerStyle={[styles.scroll, { maxWidth: containerMaxWidth }]} showsVerticalScrollIndicator={false}>
        {/* Vehicle Selector (real database vehicles only) */}
        {vehicles.length > 0 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 12 }}>
            {vehicles.map((v) => {
              const selected = (vehicle?._id || vehicle?.id) === (v._id || v.id);
              return (
                <TouchableOpacity
                  key={v._id || v.id}
                  onPress={() => setVehicle(v)}
                  style={[styles.vehChip, selected && styles.vehChipActive]}
                >
                  <Ionicons name="car-sport-outline" size={14} color={selected ? '#FFFFFF' : '#38BDF8'} />
                  <Text style={[styles.vehChipText, selected && styles.vehChipTextActive]}>
                    {v.name || `${v.brand} ${v.model}`}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        )}

        {/* Car Digital Twin Card or Honest Empty State */}
        {loadingVehicles ? (
          <GlassCard style={styles.twinHeroCard} padding={24}>
            <ActivityIndicator size="large" color="#0284C7" />
            <Text style={styles.emptyTitle}>Loading Fleet Digital Twin…</Text>
          </GlassCard>
        ) : !vehicle ? (
          <GlassCard style={styles.twinHeroCard} padding={20}>
            <Text style={styles.emptyTitle}>No Fleet Vehicle Found</Text>
            <Text style={styles.emptySub}>
              Register your vehicle first to view its live telematics mesh and link Bluetooth OBD-II scans.
            </Text>
            <TouchableOpacity style={styles.addVehBtn} onPress={() => navigation.navigate('AddVehicle')}>
              <Ionicons name="add-circle-outline" size={18} color="#FFFFFF" />
              <Text style={styles.addVehText}>Register Vehicle</Text>
            </TouchableOpacity>
          </GlassCard>
        ) : (
          <GlassCard style={styles.twinHeroCard} padding={16}>
            <Text style={styles.twinHeaderTitle}>Telematics Node Mesh</Text>
            <Text style={styles.twinHeaderSub}>
              {vehicle.plateNumber ? `${vehicle.plateNumber} · ` : ''}
              {Number(vehicle.mileage ?? 0).toLocaleString()} km odometer
            </Text>

            <View style={styles.carImgWrap}>
              <Image
                source={require('../../assets/hero_car_light.jpg')}
                style={styles.carImg}
                resizeMode="cover"
              />
            </View>

            <View style={styles.nodesRow}>
              {systems.map((s, idx) => (
                <SystemNode key={s.id} system={s} delay={idx * 150} />
              ))}
            </View>

            <InteractiveCarMesh
              vehicleName={vehicle.name || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim()}
              fuelType={vehicle.fuelType}
              systems={systems}
            />
          </GlassCard>
        )}

        {vehicle && (
          <>
            <LiveTelemetryStrip
              baseRangeKm={vehicle.rangeKm ?? 420}
              healthScore={vehicle.overallHealth ?? 90}
              fuelType={vehicle.fuelType}
            />
            <RemoteCommandConsole
              vehicleName={vehicle.name || `${vehicle.brand || ''} ${vehicle.model || ''}`.trim()}
              fuelType={vehicle.fuelType}
            />
          </>
        )}

        {/* Real Bluetooth Hardware Card (Zero Static / Demo Devices) */}
        <GlassCard style={styles.btCard} padding={16}>
          <View style={styles.btHeaderRow}>
            <View style={[styles.btIconWrap, isConnected && styles.btIconWrapActive]}>
              <Ionicons name="bluetooth" size={20} color={isConnected ? '#FFFFFF' : '#0284C7'} />
            </View>
            <View style={{ flex: 1, marginLeft: 10 }}>
              <Text style={styles.btTitle}>Bluetooth Devices & OBD-II</Text>
              <Text style={styles.btSub}>
                {isConnected
                  ? `${btDevice.name} · ${btDevice.protocol}`
                  : btState === 'scanning'
                  ? 'Scanning for nearby Bluetooth hardware…'
                  : btState === 'connecting'
                  ? 'Connecting via GATT / Serial…'
                  : btRadioNote}
              </Text>
            </View>
            <View
              style={[
                styles.btBadge,
                isConnected
                  ? styles.btBadgeOk
                  : btAvailable === false
                  ? styles.btBadgeWarn
                  : styles.btBadgeOff,
              ]}
            >
              <Text
                style={[
                  styles.btBadgeText,
                  isConnected
                    ? styles.btBadgeTextOk
                    : btAvailable === false
                    ? styles.btBadgeTextWarn
                    : styles.btBadgeTextOff,
                ]}
              >
                {isConnected ? 'CONNECTED' : btAvailable ? 'READY' : 'OFFLINE'}
              </Text>
            </View>
          </View>

          {!!btNotice && (
            <View style={[styles.btNoticeBox, btNoticeError && styles.btNoticeBoxErr]}>
              <Text style={[styles.btNotice, btNoticeError && styles.btNoticeErr]}>{btNotice}</Text>
            </View>
          )}

          {/* Connected Hardware Metadata & Real Telemetry */}
          {isConnected && btDevice && (
            <View style={styles.connectedPanel}>
              <View style={styles.metaRow}>
                <Text style={styles.metaText}>
                  ID: {btDevice.id.length > 20 ? `${btDevice.id.slice(0, 20)}…` : btDevice.id}
                </Text>
                {btDevice.manufacturer ? (
                  <Text style={styles.metaText}>OEM: {btDevice.manufacturer}</Text>
                ) : null}
                {btDevice.batteryLevel != null ? (
                  <Text style={styles.metaText}>Adapter Battery: {btDevice.batteryLevel}%</Text>
                ) : null}
              </View>

              {btDevice.services.length > 0 && (
                <View style={styles.serviceWrap}>
                  {btDevice.services.map((srv) => (
                    <View key={srv} style={styles.serviceChip}>
                      <Text style={styles.serviceChipText}>{srv}</Text>
                    </View>
                  ))}
                </View>
              )}

              <View style={styles.pidGrid}>
                <View style={styles.pidCell}>
                  <Text style={styles.pidVal}>
                    {pidTelemetry?.voltageV != null ? `${pidTelemetry.voltageV} V` : 'N/A'}
                  </Text>
                  <Text style={styles.pidLbl}>Bus Voltage</Text>
                </View>
                <View style={styles.pidCell}>
                  <Text style={styles.pidVal}>
                    {pidTelemetry?.coolantTempC != null ? `${pidTelemetry.coolantTempC}°C` : 'N/A'}
                  </Text>
                  <Text style={styles.pidLbl}>
                    {vehicle?.fuelType === 'Electric' ? 'Pack Temp' : 'Coolant'}
                  </Text>
                </View>
                <View style={styles.pidCell}>
                  <Text style={styles.pidVal}>
                    {pidTelemetry?.rpm != null ? `${pidTelemetry.rpm} rpm` : 'N/A'}
                  </Text>
                  <Text style={styles.pidLbl}>Engine RPM</Text>
                </View>
                <View style={styles.pidCell}>
                  <Text
                    style={[
                      styles.pidVal,
                      pidTelemetry?.dtcCount != null && {
                        color: pidTelemetry.dtcCount > 0 ? '#EF4444' : '#10B981',
                      },
                    ]}
                  >
                    {pidTelemetry?.dtcCount != null ? `${pidTelemetry.dtcCount} DTC` : 'N/A'}
                  </Text>
                  <Text style={styles.pidLbl}>Fault Codes</Text>
                </View>
              </View>
            </View>
          )}

          {/* Action Buttons */}
          {!isConnected ? (
            <View style={styles.btBtnCol}>
              {Platform.OS === 'web' && webBtSupported && (
                <TextInput
                  style={styles.filterInput}
                  value={btNameFilter}
                  onChangeText={setBtNameFilter}
                  placeholder="Optional device name filter (e.g. Vgate, OBD, JBL)"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              )}

              <View style={styles.btBtnRow}>
                <TouchableOpacity
                  style={styles.btPrimaryBtn}
                  onPress={() => handleScanAndPairBle(false)}
                  disabled={btState === 'scanning' || btState === 'connecting'}
                >
                  {btState === 'scanning' ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <>
                      <Ionicons name="bluetooth" size={16} color="#FFFFFF" />
                      <Text style={styles.btPrimaryText}>
                        {Platform.OS === 'web' && !webBtSupported
                          ? 'Check Web BLE'
                          : btNameFilter.trim()
                          ? `Scan "${btNameFilter.trim()}"`
                          : 'Scan Named Devices'}
                      </Text>
                    </>
                  )}
                </TouchableOpacity>

                {Platform.OS === 'web' && webSerialSupported && (
                  <TouchableOpacity
                    style={styles.btSecondaryBtn}
                    onPress={handlePairSerialObd}
                    disabled={btState === 'scanning' || btState === 'connecting'}
                  >
                    <Ionicons name="hardware-chip-outline" size={16} color="#0284C7" />
                    <Text style={styles.btSecondaryText}>Classic BT / Serial</Text>
                  </TouchableOpacity>
                )}
              </View>

              {Platform.OS === 'web' && webBtSupported && (
                <TouchableOpacity
                  style={styles.rawScanLink}
                  onPress={() => handleScanAndPairBle(true)}
                  disabled={btState === 'scanning' || btState === 'connecting'}
                >
                  <Ionicons name="radio-outline" size={13} color="#64748B" />
                  <Text style={styles.rawScanLinkText}>
                    Show all raw signals (including unnamed beacons)
                  </Text>
                </TouchableOpacity>
              )}
            </View>
          ) : (
            <View style={styles.btBtnRow}>
              <TouchableOpacity
                style={styles.btSecondaryBtn}
                onPress={handleRefreshTelemetry}
                disabled={refreshingPids}
              >
                {refreshingPids ? (
                  <ActivityIndicator size="small" color="#0284C7" />
                ) : (
                  <>
                    <Ionicons name="refresh-outline" size={16} color="#0284C7" />
                    <Text style={styles.btSecondaryText}>Refresh GATT / PIDs</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity style={styles.btDisconnectBtn} onPress={handleDisconnectBt}>
                <Ionicons name="close-circle-outline" size={16} color="#DC2626" />
                <Text style={styles.btDisconnectText}>Disconnect</Text>
              </TouchableOpacity>
            </View>
          )}

          {/* Available / Other Devices List (Phone Settings Style) */}
          <View style={styles.deviceListSection}>
            <View style={styles.deviceListHeader}>
              <Text style={styles.deviceListTitle}>
                Available & Other Devices ({knownDevices.length})
              </Text>
              <TouchableOpacity
                onPress={refreshBluetoothInventory}
                disabled={loadingDevices}
                style={styles.refreshListBtn}
              >
                <Ionicons name="refresh" size={13} color="#0284C7" />
                <Text style={styles.refreshListText}>{loadingDevices ? 'Refreshing…' : 'Refresh'}</Text>
              </TouchableOpacity>
            </View>

            {knownDevices.length === 0 ? (
              <Text style={styles.noDevicesText}>
                No Bluetooth devices selected yet. Tap "Scan All Devices" to view nearby devices (compatible OBD-II
                adapters and other Bluetooth devices), or "Classic BT / Serial" for Classic Bluetooth COM ports.
              </Text>
            ) : (
              knownDevices.map((entry) => {
                const isThisConnected = isConnected && btDevice?.id === entry.id;
                const isKnownIncompatible =
                  !entry.compatible && entry.compatibilityNote?.startsWith('Not compatible');
                return (
                  <TouchableOpacity
                    key={entry.id}
                    style={[
                      styles.deviceRow,
                      isKnownIncompatible && styles.deviceRowIncompatible,
                    ]}
                    onPress={() =>
                      isThisConnected ? handleDisconnectBt() : handleConnectKnownDevice(entry)
                    }
                    disabled={btState === 'connecting' || btState === 'scanning'}
                    activeOpacity={0.8}
                  >
                    <View style={styles.deviceIconBox}>
                      <Ionicons
                        name={entry.transport === 'bt-serial' ? 'hardware-chip-outline' : 'bluetooth'}
                        size={16}
                        color={isThisConnected ? '#10B981' : isKnownIncompatible ? '#FBBF24' : '#38BDF8'}
                      />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.deviceRowName}>{entry.name}</Text>
                      <Text
                        style={[
                          styles.deviceRowMeta,
                          isKnownIncompatible && { color: '#FBBF24' },
                        ]}
                      >
                        {entry.transport === 'bt-serial' ? 'Serial SPP' : 'BLE'} ·{' '}
                        {isThisConnected ? 'Connected (Compatible OBD-II)' : entry.compatibilityNote}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.deviceActionBtn,
                        isThisConnected
                          ? styles.deviceActionBtnDisconnect
                          : isKnownIncompatible
                          ? styles.deviceActionBtnIncompatible
                          : null,
                      ]}
                    >
                      <Text
                        style={[
                          styles.deviceActionText,
                          isThisConnected
                            ? styles.deviceActionTextDisconnect
                            : isKnownIncompatible
                            ? styles.deviceActionTextIncompatible
                            : null,
                        ]}
                      >
                        {isThisConnected
                          ? 'Disconnect'
                          : isKnownIncompatible
                          ? 'Incompatible'
                          : 'Check / Pair'}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })
            )}
          </View>
        </GlassCard>

        {/* Telemetry Status Summary */}
        {vehicle && (
          <GlassCard style={styles.statusCard} padding={16}>
            <Text style={styles.statusTitle}>Node Telemetry Diagnosis</Text>
            {systems.map((s) => (
              <View key={s.id} style={styles.statusRow}>
                <Ionicons name={s.icon} size={18} color="#0284C7" style={{ marginRight: 10 }} />
                <Text style={styles.statusLabel}>{s.label}</Text>
                <Text style={styles.statusVal}>{s.health}% Operational</Text>
              </View>
            ))}

            <TouchableOpacity
              onPress={handleSyncObd}
              disabled={syncingObd}
              style={styles.syncBtn}
            >
              <Ionicons name="pulse-outline" size={18} color="#FFFFFF" />
              <Text style={styles.syncBtnText}>
                {syncingObd
                  ? 'Saving Diagnostic Telemetry…'
                  : isConnected
                  ? 'Sync Live Bluetooth & Save Scan'
                  : 'Save Vehicle Telemetry Scan'}
              </Text>
            </TouchableOpacity>

            {lastReport && (
              <TouchableOpacity
                onPress={() =>
                  navigation.navigate('Result', {
                    scanId: lastReport._id,
                    report: lastReport,
                  })
                }
                style={styles.viewReportBtn}
              >
                <Ionicons name="document-text-outline" size={16} color="#0284C7" />
                <Text style={styles.viewReportText}>View Saved Diagnostic Report ({lastReport.score}%)</Text>
              </TouchableOpacity>
            )}
          </GlassCard>
        )}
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
    backgroundColor: '#070C18',
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(56, 189, 248, 0.18)',
    paddingBottom: 14,
  },
  headerInner: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    width: '100%',
    alignSelf: 'center',
  },
  backBtn: {
    width: 38,
    height: 38,
    borderRadius: 11,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  subtitle: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 1,
  },
  liveTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(16, 185, 129, 0.38)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 20,
    gap: 6,
  },
  liveTagIdle: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#10B981',
  },
  liveDotIdle: {
    backgroundColor: '#64748B',
  },
  liveText: {
    fontSize: 10,
    fontWeight: '800',
    color: '#34D399',
  },
  liveTextIdle: {
    color: '#94A3B8',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 40,
    alignSelf: 'center',
    width: '100%',
  },
  vehChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    marginRight: 8,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
  },
  vehChipActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#38BDF8',
  },
  vehChipText: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  vehChipTextActive: {
    color: '#FFFFFF',
  },
  twinHeroCard: {
    marginBottom: 14,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
    textAlign: 'center',
    marginTop: 8,
  },
  emptySub: {
    fontSize: 13,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  addVehBtn: {
    marginTop: 14,
    backgroundColor: '#0EA5E9',
    borderRadius: 10,
    paddingVertical: 11,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  addVehText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  twinHeaderTitle: {
    fontSize: 16.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  twinHeaderSub: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 14,
  },
  carImgWrap: {
    height: 185,
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    backgroundColor: '#070C18',
  },
  carImg: {
    width: '100%',
    height: '100%',
    opacity: 0.9,
  },
  nodesRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    marginBottom: 8,
  },
  systemNode: {
    alignItems: 'center',
  },
  nodeGrad: {
    width: 46,
    height: 46,
    borderRadius: 13,
    backgroundColor: '#070C18',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  healthDot: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nodeLabel: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  nodeHealth: {
    fontSize: 12,
    fontWeight: '800',
  },
  btCard: {
    marginBottom: 14,
  },
  btHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  btIconWrap: {
    width: 42,
    height: 42,
    borderRadius: 12,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  btIconWrapActive: {
    backgroundColor: '#0EA5E9',
    borderColor: '#38BDF8',
  },
  btTitle: {
    fontSize: 14.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  btSub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 2,
  },
  btBadge: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    borderWidth: 1,
  },
  btBadgeOk: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    borderColor: 'rgba(16, 185, 129, 0.38)',
  },
  btBadgeOff: {
    backgroundColor: 'rgba(148, 163, 184, 0.12)',
    borderColor: 'rgba(148, 163, 184, 0.25)',
  },
  btBadgeWarn: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderColor: 'rgba(239, 68, 68, 0.38)',
  },
  btBadgeText: {
    fontSize: 10,
    fontWeight: '800',
  },
  btBadgeTextOk: { color: '#34D399' },
  btBadgeTextOff: { color: '#94A3B8' },
  btBadgeTextWarn: { color: '#F87171' },
  btNoticeBox: {
    marginTop: 10,
    backgroundColor: '#070C18',
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
  },
  btNoticeBoxErr: {
    backgroundColor: 'rgba(239, 68, 68, 0.12)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  btNotice: {
    fontSize: 11.5,
    color: '#CBD5E1',
    lineHeight: 16,
  },
  btNoticeErr: {
    color: '#FCA5A5',
  },
  connectedPanel: {
    marginTop: 10,
  },
  metaRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 6,
  },
  metaText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  serviceWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 8,
  },
  serviceChip: {
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderColor: 'rgba(56, 189, 248, 0.32)',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  serviceChipText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#38BDF8',
  },
  pidGrid: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 6,
  },
  pidCell: {
    flex: 1,
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 10,
    paddingVertical: 9,
    alignItems: 'center',
  },
  pidVal: {
    fontSize: 13.5,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  pidLbl: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  btBtnCol: {
    marginTop: 12,
  },
  filterInput: {
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 12.5,
    color: '#F8FAFC',
  },
  rawScanLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 8,
    paddingVertical: 4,
  },
  rawScanLinkText: {
    fontSize: 11,
    color: '#94A3B8',
    fontWeight: '600',
  },
  btBtnRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 10,
  },
  btPrimaryBtn: {
    flex: 1.2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: '#0EA5E9',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  btPrimaryText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '800',
  },
  btSecondaryBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.35)',
    borderRadius: 10,
    paddingVertical: 11,
    paddingHorizontal: 10,
  },
  btSecondaryText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '700',
  },
  btDisconnectBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
    borderRadius: 10,
    paddingVertical: 11,
  },
  btDisconnectText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '700',
  },
  deviceListSection: {
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.14)',
  },
  deviceListHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  deviceListTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  refreshListBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 8,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
  },
  refreshListText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#38BDF8',
  },
  noDevicesText: {
    fontSize: 11.5,
    color: '#94A3B8',
    lineHeight: 16,
  },
  deviceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 12,
    padding: 10,
    marginTop: 6,
    gap: 10,
  },
  deviceRowIncompatible: {
    backgroundColor: 'rgba(245, 158, 11, 0.09)',
    borderColor: 'rgba(245, 158, 11, 0.32)',
  },
  deviceIconBox: {
    width: 34,
    height: 34,
    borderRadius: 9,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  deviceRowName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  deviceRowMeta: {
    fontSize: 11,
    color: '#94A3B8',
    marginTop: 1,
  },
  deviceActionBtn: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0EA5E9',
  },
  deviceActionBtnDisconnect: {
    backgroundColor: 'rgba(239, 68, 68, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  deviceActionBtnIncompatible: {
    backgroundColor: 'rgba(245, 158, 11, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  deviceActionText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  deviceActionTextDisconnect: {
    color: '#F87171',
  },
  deviceActionTextIncompatible: {
    color: '#FBBF24',
  },
  statusCard: {
    padding: 16,
    marginBottom: 20,
  },
  statusTitle: {
    fontSize: 15.5,
    fontWeight: '800',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.12)',
  },
  statusLabel: {
    flex: 1,
    fontSize: 13,
    color: '#CBD5E1',
    fontWeight: '600',
  },
  statusVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#38BDF8',
  },
  syncBtn: {
    marginTop: 14,
    backgroundColor: '#0EA5E9',
    borderRadius: 12,
    paddingVertical: 13,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  syncBtnText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 13.5,
  },
  viewReportBtn: {
    marginTop: 10,
    backgroundColor: 'rgba(14, 165, 233, 0.12)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.32)',
    borderRadius: 10,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  viewReportText: {
    color: '#38BDF8',
    fontWeight: '700',
    fontSize: 12.5,
  },
});
