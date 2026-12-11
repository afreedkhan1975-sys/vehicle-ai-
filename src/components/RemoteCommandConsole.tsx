import React, { useState, useRef, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

interface RemoteCommandConsoleProps {
  vehicleName?: string;
  fuelType?: string;
}

export default function RemoteCommandConsole({
  vehicleName = 'Active Vehicle',
  fuelType = 'Electric',
}: RemoteCommandConsoleProps) {
  const [locked, setLocked] = useState(true);
  const [sentryArmed, setSentryArmed] = useState(true);
  const [climateOn, setClimateOn] = useState(false);
  const [targetTemp, setTargetTemp] = useState(21);
  const [chargeLimit, setChargeLimit] = useState<80 | 90 | 100>(80);
  const [beaconActive, setBeaconActive] = useState(false);
  const [lastCommand, setLastCommand] = useState<string>('Encrypted key-fob channel ready');

  const beaconOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!beaconActive) return;
    const seq = Animated.sequence([
      Animated.timing(beaconOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(beaconOpacity, { toValue: 0.2, duration: 180, useNativeDriver: true }),
      Animated.timing(beaconOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
      Animated.timing(beaconOpacity, { toValue: 0, duration: 350, useNativeDriver: true }),
    ]);
    seq.start(() => setBeaconActive(false));
  }, [beaconActive, beaconOpacity]);

  const toggleLock = () => {
    const next = !locked;
    setLocked(next);
    setLastCommand(`${vehicleName} ${next ? 'locked & deadbolted' : 'unlocked via mobile key'}`);
  };

  const toggleSentry = () => {
    const next = !sentryArmed;
    setSentryArmed(next);
    setLastCommand(`Sentry 360° perimeter guard ${next ? 'armed' : 'placed on standby'}`);
  };

  const toggleClimate = () => {
    const next = !climateOn;
    setClimateOn(next);
    setLastCommand(next ? `Cabin pre-conditioning set to ${targetTemp}°C` : 'Cabin HVAC turned off');
  };

  const stepTemp = (delta: number) => {
    const next = Math.max(16, Math.min(28, targetTemp + delta));
    setTargetTemp(next);
    if (!climateOn) setClimateOn(true);
    setLastCommand(`Climate target adjusted to ${next}°C`);
  };

  const triggerBeacon = () => {
    setBeaconActive(true);
    setLastCommand('Remote headlight flash & horn chirp dispatched');
  };

  const selectLimit = (pct: 80 | 90 | 100) => {
    setChargeLimit(pct);
    setLastCommand(`${fuelType === 'Electric' ? 'Charge' : 'Energy reserve'} cap set to ${pct}%`);
  };

  return (
    <View style={styles.card}>
      <View pointerEvents="none" style={styles.topSheen} />

      <View style={styles.headerRow}>
        <View style={styles.titleRow}>
          <View style={styles.cmdIcon}>
            <Ionicons name="key-outline" size={14} color="#38BDF8" />
          </View>
          <View>
            <Text style={styles.eyebrow}>REMOTE VEHICLE COMMANDS</Text>
            <Text style={styles.statusText} numberOfLines={1}>{lastCommand}</Text>
          </View>
        </View>
        <Animated.View style={[styles.beaconFlashBadge, { opacity: beaconOpacity }]}>
          <Ionicons name="flashlight" size={11} color="#FBBF24" />
          <Text style={styles.beaconFlashText}>SIGNAL SENT</Text>
        </Animated.View>
      </View>

      {/* Primary Lock / Sentry / Flash Buttons */}
      <View style={styles.actionRow}>
        <TouchableOpacity
          onPress={toggleLock}
          activeOpacity={0.82}
          style={[
            styles.cmdTile,
            locked ? styles.cmdTileEmerald : styles.cmdTileAmber,
          ]}
        >
          <Ionicons
            name={locked ? 'lock-closed' : 'lock-open'}
            size={18}
            color={locked ? '#34D399' : '#FBBF24'}
          />
          <Text style={styles.cmdTileLabel}>{locked ? 'Locked' : 'Unlocked'}</Text>
          <Text style={[styles.cmdTileState, { color: locked ? '#34D399' : '#FBBF24' }]}>
            {locked ? 'SECURE' : 'OPEN'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={toggleSentry}
          activeOpacity={0.82}
          style={[styles.cmdTile, sentryArmed && styles.cmdTileIndigo]}
        >
          <Ionicons
            name={sentryArmed ? 'eye' : 'eye-off-outline'}
            size={18}
            color={sentryArmed ? '#818CF8' : '#64748B'}
          />
          <Text style={styles.cmdTileLabel}>Sentry 360°</Text>
          <Text style={[styles.cmdTileState, { color: sentryArmed ? '#A5B4FC' : '#64748B' }]}>
            {sentryArmed ? 'ARMED' : 'STANDBY'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={triggerBeacon}
          activeOpacity={0.82}
          style={[styles.cmdTile, beaconActive && styles.cmdTileAmber]}
        >
          <Ionicons name="radio-outline" size={18} color="#38BDF8" />
          <Text style={styles.cmdTileLabel}>Locate Car</Text>
          <Text style={[styles.cmdTileState, { color: '#38BDF8' }]}>FLASH</Text>
        </TouchableOpacity>
      </View>

      {/* Climate + Charge Limit Controls */}
      <View style={styles.bottomControls}>
        <View style={styles.climateBox}>
          <TouchableOpacity onPress={toggleClimate} style={styles.climateToggle} activeOpacity={0.8}>
            <Ionicons
              name={climateOn ? 'snow' : 'thermometer-outline'}
              size={15}
              color={climateOn ? '#38BDF8' : '#94A3B8'}
            />
            <Text style={[styles.climateLabel, climateOn && { color: '#38BDF8' }]}>
              {climateOn ? 'Pre-Conditioning' : 'Cabin Climate'}
            </Text>
          </TouchableOpacity>

          <View style={styles.stepperRow}>
            <TouchableOpacity onPress={() => stepTemp(-1)} style={styles.stepBtn} activeOpacity={0.75}>
              <Ionicons name="remove" size={14} color="#F8FAFC" />
            </TouchableOpacity>
            <Text style={[styles.tempVal, climateOn && { color: '#38BDF8' }]}>{targetTemp}°C</Text>
            <TouchableOpacity onPress={() => stepTemp(1)} style={styles.stepBtn} activeOpacity={0.75}>
              <Ionicons name="add" size={14} color="#F8FAFC" />
            </TouchableOpacity>
          </View>
        </View>

        <View style={styles.limitBox}>
          <Text style={styles.limitTitle}>
            {fuelType === 'Electric' ? 'CHARGE TARGET' : 'RANGE RESERVE'}
          </Text>
          <View style={styles.limitPills}>
            {([80, 90, 100] as const).map((pct) => {
              const active = chargeLimit === pct;
              return (
                <TouchableOpacity
                  key={pct}
                  onPress={() => selectLimit(pct)}
                  style={[styles.limitPill, active && styles.limitPillActive]}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.limitPillText, active && styles.limitPillTextActive]}>
                    {pct}%
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#0D1526',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.22)',
    padding: 15,
    marginBottom: 16,
    position: 'relative',
    overflow: 'hidden',
  },
  topSheen: {
    position: 'absolute',
    top: 0,
    left: 24,
    right: 24,
    height: 1,
    backgroundColor: 'rgba(56, 189, 248, 0.28)',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
    flex: 1,
  },
  cmdIcon: {
    width: 30,
    height: 30,
    borderRadius: 9,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.0,
    color: '#38BDF8',
  },
  statusText: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 1,
  },
  beaconFlashBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderWidth: 1,
    borderColor: 'rgba(245, 158, 11, 0.45)',
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  beaconFlashText: {
    fontSize: 9.5,
    fontWeight: '800',
    color: '#FBBF24',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 10,
  },
  cmdTile: {
    flex: 1,
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    borderRadius: 14,
    paddingVertical: 11,
    alignItems: 'center',
    gap: 4,
  },
  cmdTileEmerald: {
    backgroundColor: 'rgba(16, 185, 129, 0.1)',
    borderColor: 'rgba(16, 185, 129, 0.35)',
  },
  cmdTileAmber: {
    backgroundColor: 'rgba(245, 158, 11, 0.12)',
    borderColor: 'rgba(245, 158, 11, 0.4)',
  },
  cmdTileIndigo: {
    backgroundColor: 'rgba(129, 140, 248, 0.12)',
    borderColor: 'rgba(129, 140, 248, 0.38)',
  },
  cmdTileLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  cmdTileState: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
  },
  bottomControls: {
    flexDirection: 'row',
    gap: 8,
  },
  climateBox: {
    flex: 1.15,
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    borderRadius: 14,
    padding: 10,
    justifyContent: 'space-between',
  },
  climateToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  climateLabel: {
    fontSize: 11,
    fontWeight: '700',
    color: '#CBD5E1',
  },
  stepperRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  stepBtn: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: '#131F36',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tempVal: {
    fontSize: 15,
    fontWeight: '900',
    color: '#F8FAFC',
  },
  limitBox: {
    flex: 1,
    backgroundColor: '#070C18',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.14)',
    borderRadius: 14,
    padding: 10,
    justifyContent: 'space-between',
  },
  limitTitle: {
    fontSize: 9.5,
    fontWeight: '800',
    letterSpacing: 0.7,
    color: '#64748B',
    marginBottom: 8,
  },
  limitPills: {
    flexDirection: 'row',
    gap: 5,
  },
  limitPill: {
    flex: 1,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#0D1526',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    alignItems: 'center',
  },
  limitPillActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.2)',
    borderColor: '#38BDF8',
  },
  limitPillText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
  },
  limitPillTextActive: {
    color: '#38BDF8',
    fontWeight: '800',
  },
});
