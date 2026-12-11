import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Animated } from 'react-native';
import Svg, { Path, Rect, Line, Circle, Defs, LinearGradient as SvgGrad, Stop } from 'react-native-svg';
import { Ionicons } from '@expo/vector-icons';

export type MeshSystemNode = {
  id: string;
  label: string;
  health: number;
  icon: keyof typeof Ionicons.glyphMap;
  metricLabel?: string;
  detail?: string;
  actionLabel?: string;
};

interface InteractiveCarMeshProps {
  vehicleName?: string;
  fuelType?: string;
  systems: MeshSystemNode[];
  onInspectSystem?: (node: MeshSystemNode) => void;
}

const NODE_COORDS: Record<string, { xPct: number; yPct: number }> = {
  engine: { xPct: 24, yPct: 48 },
  battery: { xPct: 50, yPct: 52 },
  brakes: { xPct: 77, yPct: 48 },
  tyres: { xPct: 68, yPct: 74 },
};

export default function InteractiveCarMesh({
  vehicleName = 'Active Vehicle',
  fuelType = 'Electric',
  systems,
  onInspectSystem,
}: InteractiveCarMeshProps) {
  const [selectedId, setSelectedId] = useState<string>(systems[0]?.id || 'engine');
  const [viewMode, setViewMode] = useState<'CHASSIS' | 'POWERFLOW'>('CHASSIS');
  const [flowTick, setFlowTick] = useState(0);
  const pulseAnim = useRef(new Animated.Value(0.45)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, { toValue: 1, duration: 1050, useNativeDriver: true }),
        Animated.timing(pulseAnim, { toValue: 0.45, duration: 1050, useNativeDriver: true }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [pulseAnim]);

  useEffect(() => {
    if (viewMode !== 'POWERFLOW') return;
    const timer = setInterval(() => setFlowTick((t) => (t + 1) % 12), 450);
    return () => clearInterval(timer);
  }, [viewMode]);

  const activeNode = systems.find((s) => s.id === selectedId) || systems[0];
  const getHealthColor = (h: number) => (h >= 85 ? '#10B981' : h >= 68 ? '#38BDF8' : '#F59E0B');

  const getDiagnostics = (node: MeshSystemNode) => {
    const h = node.health;
    if (node.id === 'engine') {
      return {
        temp: h >= 85 ? '64°C' : '81°C',
        efficiency: h >= 85 ? '97.4%' : '88.1%',
        note: `${fuelType === 'Electric' ? 'Dual-inverter drive unit' : 'Combustion powertrain'} telemetry nominal with smooth torque vectoring.`,
      };
    }
    if (node.id === 'battery') {
      return {
        temp: h >= 85 ? '31°C' : '41°C',
        efficiency: `${h}% SOH`,
        note: 'High-voltage pack cell balance delta within 0.014V across all active modules.',
      };
    }
    if (node.id === 'brakes') {
      return {
        temp: '42°C',
        efficiency: h >= 85 ? '94% Pad' : '72% Pad',
        note: 'Regenerative blending + hydraulic caliper pressure balanced across front/rear axles.',
      };
    }
    return {
      temp: '33 PSI',
      efficiency: `${h}% Tread`,
      note: 'All four corners holding nominal cold-inflation targets with even contact patch.',
    };
  };

  const diag = activeNode ? getDiagnostics(activeNode) : null;
  const beamX = 110 + ((flowTick * 14) % 156);

  return (
    <View style={styles.wrap}>
      <View style={styles.headerRow}>
        <View style={styles.titleWrap}>
          <View style={styles.liveDot} />
          <Text style={styles.heading}>INTERACTIVE CHASSIS TELEMETRY</Text>
        </View>
        <View style={styles.modeSwitch}>
          {(['CHASSIS', 'POWERFLOW'] as const).map((m) => (
            <TouchableOpacity
              key={m}
              onPress={() => setViewMode(m)}
              style={[styles.modePill, viewMode === m && styles.modePillActive]}
              activeOpacity={0.8}
            >
              <Text style={[styles.modePillText, viewMode === m && styles.modePillTextActive]}>
                {m === 'CHASSIS' ? 'Nodes' : 'Powerflow'}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>

      {/* Precision SVG Vehicle Schematic Canvas */}
      <View style={styles.canvas}>
        <View style={styles.chassisStage}>
          <Svg width="100%" height={152} viewBox="0 0 360 152">
            <Defs>
              <SvgGrad id="chassisFill" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={viewMode === 'POWERFLOW' ? '#10B981' : '#0EA5E9'} stopOpacity="0.22" />
                <Stop offset="0.5" stopColor="#38BDF8" stopOpacity="0.32" />
                <Stop offset="1" stopColor="#818CF8" stopOpacity="0.22" />
              </SvgGrad>
              <SvgGrad id="energyBeam" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor="#10B981" stopOpacity="0.1" />
                <Stop offset="0.5" stopColor="#34D399" stopOpacity="0.95" />
                <Stop offset="1" stopColor="#38BDF8" stopOpacity="0.1" />
              </SvgGrad>
            </Defs>

            {[36, 74, 112].map((y) => (
              <Line key={`h-${y}`} x1="12" y1={y} x2="348" y2={y} stroke="rgba(148,163,184,0.1)" strokeWidth="1" />
            ))}
            {[70, 140, 210, 280].map((x) => (
              <Line key={`v-${x}`} x1={x} y1="12" x2={x} y2="140" stroke="rgba(148,163,184,0.1)" strokeWidth="1" />
            ))}

            <Rect x="42" y="108" width="276" height="10" rx="5" fill="rgba(14, 165, 233, 0.14)" />

            <Path
              d="M 48 92 L 54 74 C 66 64 98 58 128 56 L 164 36 C 188 30 228 31 258 46 L 296 60 C 314 66 322 76 320 92 L 306 96 L 284 96 C 282 81 258 81 256 96 L 116 96 C 114 81 90 81 88 96 L 56 96 Z"
              fill="url(#chassisFill)"
              stroke={viewMode === 'POWERFLOW' ? '#34D399' : '#38BDF8'}
              strokeWidth="1.9"
            />

            <Path
              d="M 138 56 L 168 39 C 190 34 222 35 246 47 L 266 57 Z"
              fill="rgba(5, 8, 17, 0.72)"
              stroke="rgba(148, 163, 184, 0.45)"
              strokeWidth="1.2"
            />

            {/* Battery / Energy Spine */}
            <Rect
              x="128"
              y="84"
              width="120"
              height="6"
              rx="3"
              fill={viewMode === 'POWERFLOW' ? 'rgba(16, 185, 129, 0.7)' : 'rgba(16, 185, 129, 0.42)'}
              stroke="#34D399"
              strokeWidth="1"
            />

            {/* Animated Energy Vector Line when POWERFLOW is active */}
            {viewMode === 'POWERFLOW' && (
              <>
                <Line x1="102" y1="87" x2="270" y2="87" stroke="url(#energyBeam)" strokeWidth="2.5" />
                <Circle cx={beamX} cy="87" r="4" fill="#34D399" />
                <Circle cx={Math.max(106, 372 - beamX)} cy="87" r="3" fill="#38BDF8" />
                <Circle cx="102" cy="96" r="21" fill="none" stroke="rgba(16, 185, 129, 0.55)" strokeWidth="1.5" />
                <Circle cx="270" cy="96" r="21" fill="none" stroke="rgba(56, 189, 248, 0.55)" strokeWidth="1.5" />
              </>
            )}

            <Circle cx="102" cy="96" r="16" fill="#070C18" stroke="#38BDF8" strokeWidth="2.2" />
            <Circle cx="102" cy="96" r="7" fill="rgba(56, 189, 248, 0.28)" stroke="#94A3B8" strokeWidth="1" />
            <Circle cx="270" cy="96" r="16" fill="#070C18" stroke="#38BDF8" strokeWidth="2.2" />
            <Circle cx="270" cy="96" r="7" fill="rgba(56, 189, 248, 0.28)" stroke="#94A3B8" strokeWidth="1" />
          </Svg>

          {/* Interactive Pulsing Node Hotspots */}
          {systems.map((sys) => {
            const coord = NODE_COORDS[sys.id] || { xPct: 50, yPct: 50 };
            const active = sys.id === activeNode?.id;
            const clr = getHealthColor(sys.health);

            return (
              <TouchableOpacity
                key={sys.id}
                onPress={() => setSelectedId(sys.id)}
                activeOpacity={0.85}
                style={[styles.hotspotAnchor, { left: `${coord.xPct}%`, top: `${coord.yPct}%` } as any]}
              >
                <Animated.View
                  style={[
                    styles.pulseRing,
                    {
                      borderColor: clr,
                      opacity: active ? pulseAnim : 0.35,
                      transform: [{ scale: active ? 1.28 : 0.95 }],
                    },
                  ]}
                />
                <View
                  style={[
                    styles.nodePill,
                    active && styles.nodePillActive,
                    { borderColor: active ? clr : 'rgba(148,163,184,0.35)' },
                  ]}
                >
                  <View style={[styles.nodeDot, { backgroundColor: clr }]} />
                  <Text style={styles.nodePillText}>
                    {viewMode === 'POWERFLOW'
                      ? `${sys.id === 'engine' ? '64°C' : sys.id === 'battery' ? '+18kW' : sys.id === 'brakes' ? 'Regen' : '33 PSI'}`
                      : `${sys.label.split(' ')[0]} · ${sys.health}%`}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          })}
        </View>
      </View>

      {/* Selected Node Live Inspector */}
      {activeNode && diag && (
        <View style={styles.inspector}>
          <View style={styles.inspTop}>
            <View style={styles.inspTitleRow}>
              <View style={[styles.inspIcon, { borderColor: `${getHealthColor(activeNode.health)}55` }]}>
                <Ionicons name={activeNode.icon} size={17} color={getHealthColor(activeNode.health)} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.inspTitle}>{activeNode.label}</Text>
                <Text style={styles.inspSub}>{vehicleName} · Node Online</Text>
              </View>
            </View>
            <View style={[styles.inspScorePill, { backgroundColor: `${getHealthColor(activeNode.health)}20` }]}>
              <Text style={[styles.inspScoreText, { color: getHealthColor(activeNode.health) }]}>
                {activeNode.health}% Health
              </Text>
            </View>
          </View>

          <Text style={styles.inspNote}>{diag.note}</Text>

          <View style={styles.inspMetricsRow}>
            <View style={styles.inspMetricBox}>
              <Text style={styles.inspMetricLabel}>THERMAL / LOAD</Text>
              <Text style={styles.inspMetricVal}>{diag.temp}</Text>
            </View>
            <View style={styles.inspMetricBox}>
              <Text style={styles.inspMetricLabel}>EFFICIENCY</Text>
              <Text style={styles.inspMetricVal}>{diag.efficiency}</Text>
            </View>
            {onInspectSystem && (
              <TouchableOpacity
                style={styles.inspActionBtn}
                onPress={() => onInspectSystem(activeNode)}
                activeOpacity={0.85}
              >
                <Ionicons name="scan-outline" size={14} color="#FFFFFF" />
                <Text style={styles.inspActionText}>Run Node Check</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 10,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  titleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  liveDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
    backgroundColor: '#10B981',
  },
  heading: {
    fontSize: 10,
    fontWeight: '800',
    letterSpacing: 1.1,
    color: '#38BDF8',
  },
  modeSwitch: {
    flexDirection: 'row',
    backgroundColor: '#070C18',
    borderRadius: 9,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.2)',
    padding: 2,
  },
  modePill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 7,
  },
  modePillActive: {
    backgroundColor: 'rgba(14, 165, 233, 0.24)',
  },
  modePillText: {
    fontSize: 10.5,
    fontWeight: '700',
    color: '#64748B',
  },
  modePillTextActive: {
    color: '#38BDF8',
  },
  canvas: {
    position: 'relative',
    backgroundColor: 'rgba(5, 8, 17, 0.72)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.2)',
    overflow: 'hidden',
    marginBottom: 10,
    alignItems: 'center',
  },
  chassisStage: {
    width: '100%',
    maxWidth: 440,
    position: 'relative',
  },
  hotspotAnchor: {
    position: 'absolute',
    marginLeft: -42,
    marginTop: -14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pulseRing: {
    position: 'absolute',
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1.5,
  },
  nodePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: 'rgba(7, 12, 24, 0.92)',
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  nodePillActive: {
    backgroundColor: '#0F1C33',
  },
  nodeDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  nodePillText: {
    fontSize: 10,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  inspector: {
    backgroundColor: 'rgba(7, 12, 24, 0.85)',
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.16)',
    padding: 12,
  },
  inspTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  inspTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  inspIcon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.9)',
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  inspTitle: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  inspSub: {
    fontSize: 11,
    color: '#94A3B8',
  },
  inspScorePill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  inspScoreText: {
    fontSize: 11,
    fontWeight: '800',
  },
  inspNote: {
    fontSize: 11.5,
    color: '#CBD5E1',
    lineHeight: 17,
    marginBottom: 10,
  },
  inspMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  inspMetricBox: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: 'rgba(148, 163, 184, 0.12)',
  },
  inspMetricLabel: {
    fontSize: 9,
    fontWeight: '700',
    color: '#64748B',
    letterSpacing: 0.6,
  },
  inspMetricVal: {
    fontSize: 13,
    fontWeight: '800',
    color: '#F8FAFC',
    marginTop: 2,
  },
  inspActionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#0284C7',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  inspActionText: {
    fontSize: 11.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
