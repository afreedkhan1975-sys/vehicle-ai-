import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity } from 'react-native';
import Svg, { Polyline, Defs, LinearGradient as SvgGrad, Stop, Polygon } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

export type DriveMode = 'ECO' | 'COMFORT' | 'SPORT' | 'TRACK';

interface LiveTelemetryStripProps {
  baseRangeKm: number;
  healthScore: number;
  fuelType?: string;
}

const MODE_PROFILES: Record<
  DriveMode,
  {
    color: string;
    rangeFactor: number;
    regenPct: string;
    responseMs: string;
    peakKw: number;
    curve: number[];
    summary: string;
  }
> = {
  ECO: {
    color: '#10B981',
    rangeFactor: 1.12,
    regenPct: '34%',
    responseMs: '62 ms',
    peakKw: 118,
    curve: [28, 36, 42, 48, 52, 50, 44, 38, 41, 46, 51, 56],
    summary: 'Maximum regen & thermal efficiency curve active',
  },
  COMFORT: {
    color: '#38BDF8',
    rangeFactor: 1.0,
    regenPct: '24%',
    responseMs: '38 ms',
    peakKw: 184,
    curve: [38, 52, 58, 66, 61, 54, 60, 68, 63, 57, 64, 69],
    summary: 'Balanced chassis damping & daily commuter delivery',
  },
  SPORT: {
    color: '#818CF8',
    rangeFactor: 0.87,
    regenPct: '18%',
    responseMs: '18 ms',
    peakKw: 265,
    curve: [55, 76, 84, 72, 88, 92, 79, 86, 94, 81, 89, 95],
    summary: 'Sharpened inverter response & active torque vectoring',
  },
  TRACK: {
    color: '#F59E0B',
    rangeFactor: 0.74,
    regenPct: '12%',
    responseMs: '9 ms',
    peakKw: 340,
    curve: [70, 92, 98, 86, 96, 100, 91, 97, 99, 88, 95, 100],
    summary: 'Peak powertrain cooling + unthrottled peak output',
  },
};

export default function LiveTelemetryStrip({
  baseRangeKm,
  healthScore,
  fuelType = 'Electric',
}: LiveTelemetryStripProps) {
  const [mode, setMode] = useState<DriveMode>('COMFORT');
  const [liveStream, setLiveStream] = useState(true);
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    if (!liveStream) return;
    const id = setInterval(() => setPhase((p) => (p + 1) % 12), 950);
    return () => clearInterval(id);
  }, [liveStream]);

  const prof = MODE_PROFILES[mode];
  const projectedRange = Math.max(0, Math.round((baseRangeKm || 420) * prof.rangeFactor));

  const rotatedCurve = prof.curve.map((_, i) => prof.curve[(i + phase) % prof.curve.length]);
  const liveOutputKw = Math.round((prof.peakKw * rotatedCurve[rotatedCurve.length - 1]) / 100);

  const w = 280;
  const h = 50;
  const stepX = w / (rotatedCurve.length - 1);
  const pts = rotatedCurve.map((v, i) => `${(i * stepX).toFixed(1)},${(h - (v / 100) * (h - 8) - 4).toFixed(1)}`);
  const polyPoints = pts.join(' ');
  const fillPoints = `0,${h} ${polyPoints} ${w},${h}`;

  return (
    <View style={styles.card}>
      <View style={styles.topRow}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>DRIVE DYNAMICS & POWER CURVE</Text>
          <Text style={styles.sub}>{prof.summary}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setLiveStream(!liveStream)}
          activeOpacity={0.8}
          style={[
            styles.healthPill,
            {
              borderColor: liveStream ? `${prof.color}65` : 'rgba(148,163,184,0.28)',
              backgroundColor: liveStream ? `${prof.color}1C` : 'rgba(15,23,42,0.85)',
            },
          ]}
        >
          <Ionicons name={liveStream ? 'pulse' : 'pause-circle-outline'} size={12} color={liveStream ? prof.color : '#94A3B8'} />
          <Text style={[styles.healthPillText, { color: liveStream ? prof.color : '#94A3B8' }]}>
            {liveStream ? `LIVE · ${liveOutputKw} kW` : `${healthScore}% Ready`}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Interactive Drive Mode Selector */}
      <View style={styles.modeRow}>
        {(['ECO', 'COMFORT', 'SPORT', 'TRACK'] as DriveMode[]).map((m) => {
          const active = mode === m;
          const mColor = MODE_PROFILES[m].color;
          return (
            <TouchableOpacity
              key={m}
              onPress={() => setMode(m)}
              activeOpacity={0.85}
              style={[
                styles.modeBtn,
                active && { backgroundColor: `${mColor}22`, borderColor: mColor },
              ]}
            >
              <Text style={[styles.modeText, active && { color: mColor, fontWeight: '800' }]}>{m}</Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* SVG Live Telemetry Oscilloscope + Dynamic Readouts */}
      <View style={styles.telemetryBody}>
        <View style={styles.sparkWrap}>
          <Svg width="100%" height={50} viewBox={`0 0 ${w} ${h}`} preserveAspectRatio="none">
            <Defs>
              <SvgGrad id="waveArea" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={prof.color} stopOpacity="0.48" />
                <Stop offset="1" stopColor={prof.color} stopOpacity="0" />
              </SvgGrad>
            </Defs>
            <Polygon points={fillPoints} fill="url(#waveArea)" />
            <Polyline
              points={polyPoints}
              fill="none"
              stroke={prof.color}
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </Svg>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCell}>
            <Text style={styles.statLbl}>PROJECTED RANGE</Text>
            <Text style={[styles.statVal, { color: prof.color }]}>{projectedRange} km</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statCell}>
            <Text style={styles.statLbl}>{fuelType === 'Electric' ? 'REGEN GAIN' : 'EFFICIENCY'}</Text>
            <Text style={styles.statVal}>{prof.regenPct}</Text>
          </View>
          <View style={styles.divider} />
          <View style={styles.statCell}>
            <Text style={styles.statLbl}>BUS LATENCY</Text>
            <Text style={styles.statVal}>{prof.responseMs}</Text>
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
    borderColor: 'rgba(56, 189, 248, 0.2)',
    padding: 15,
    marginBottom: 16,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#38BDF8',
  },
  sub: {
    fontSize: 11.5,
    color: '#94A3B8',
    marginTop: 3,
  },
  healthPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
  },
  healthPillText: {
    fontSize: 11,
    fontWeight: '800',
  },
  modeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 12,
  },
  modeBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    alignItems: 'center',
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
  },
  modeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#94A3B8',
    letterSpacing: 0.6,
  },
  telemetryBody: {
    backgroundColor: 'rgba(5, 8, 17, 0.7)',
    borderRadius: 14,
    padding: 10,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.12)',
  },
  sparkWrap: {
    width: '100%',
    height: 50,
    marginBottom: 8,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: 'rgba(148, 163, 184, 0.12)',
  },
  statCell: {
    flex: 1,
    alignItems: 'center',
  },
  statLbl: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  statVal: {
    fontSize: 14,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },
  divider: {
    width: 1,
    height: 24,
    backgroundColor: 'rgba(148, 163, 184, 0.16)',
  },
});
