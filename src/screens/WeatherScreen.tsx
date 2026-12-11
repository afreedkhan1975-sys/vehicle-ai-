import React, { useState, useEffect, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import GlassCard from '../components/GlassCard';
import { useSafeTop } from '../utils/layout';
import LocationPickerModal from '../components/LocationPickerModal';
import { ResolvedLocation, resolveCurrentLocation, LocationStatus } from '../utils/locationService';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

function getWeatherMeta(code: number): { condition: string; icon: IconName } {
  if (code === 0) return { condition: 'Clear Sky', icon: 'sunny-outline' };
  if (code >= 1 && code <= 3) return { condition: 'Partly Cloudy', icon: 'partly-sunny-outline' };
  if (code >= 45 && code <= 48) return { condition: 'Foggy', icon: 'cloud-outline' };
  if (code >= 51 && code <= 67) return { condition: 'Rainy', icon: 'rainy-outline' };
  if (code >= 71 && code <= 77) return { condition: 'Snowy', icon: 'snow-outline' };
  if (code >= 80 && code <= 82) return { condition: 'Showers', icon: 'thunderstorm-outline' };
  if (code >= 95) return { condition: 'Thunderstorm', icon: 'thunderstorm-outline' };
  return { condition: 'Fair Weather', icon: 'sunny-outline' };
}

export default function WeatherScreen({ navigation }: any) {
  const safeTop = useSafeTop(8);
  const [loading, setLoading] = useState(true);
  const [cityName, setCityName] = useState('Locating…');
  const [locStatus, setLocStatus] = useState<LocationStatus>('granted');
  const [locMessage, setLocMessage] = useState('');
  const [resolvedLoc, setResolvedLoc] = useState<ResolvedLocation | null>(null);
  const [locModalVisible, setLocModalVisible] = useState(false);
  const [weather, setWeather] = useState<{
    weathercode: number;
    temperature: number;
    feelsLike: number;
    condition: string;
    icon: IconName;
    humidity: number;
    windSpeed: number;
    visibility: number;
    uvIndex: number;
    rainProbability: number;
    forecast: Array<{ day: string; icon: IconName; rain: number; low: number; high: number }>;
  } | null>(null);

  const loadWeather = useCallback(async (overrideLoc?: ResolvedLocation) => {
    setLoading(true);
    try {
      const resolved = overrideLoc || (await resolveCurrentLocation());
      setResolvedLoc(resolved);
      setLocStatus(resolved.status);
      setLocMessage(resolved.message);
      setCityName(resolved.label);

      if (!resolved.coords) {
        setWeather(null);
        return;
      }

      const { lat, lon } = resolved.coords;
      const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relative_humidity_2m,precipitation_probability,windspeed_10m,uv_index&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&timezone=auto`;
      const res = await fetch(url);
      const data = await res.json();

      if (data?.current_weather) {
        const cur = data.current_weather;
        const meta = getWeatherMeta(cur.weathercode || 0);
        const humidity = data?.hourly?.relative_humidity_2m?.[0] ?? 0;
        const rainProb = data?.hourly?.precipitation_probability?.[0] ?? data?.daily?.precipitation_probability_max?.[0] ?? 0;
        const uv = data?.hourly?.uv_index?.[0] ? Math.round(data.hourly.uv_index[0]) : 0;

        const days = ['Today', 'Tomorrow', 'Day 3', 'Day 4', 'Day 5'];
        const daily = data?.daily || {};
        const forecastList = days.map((d, i) => {
          const code = daily?.weathercode?.[i] ?? 0;
          const m = getWeatherMeta(code);
          return {
            day: d,
            icon: m.icon,
            rain: daily?.precipitation_probability_max?.[i] ?? 0,
            low: daily?.temperature_2m_min?.[i] != null ? Math.round(daily.temperature_2m_min[i]) : Math.round(cur.temperature - 4),
            high: daily?.temperature_2m_max?.[i] != null ? Math.round(daily.temperature_2m_max[i]) : Math.round(cur.temperature + 2),
          };
        });

        setWeather({
          weathercode: cur.weathercode,
          temperature: Math.round(cur.temperature),
          feelsLike: Math.round(cur.temperature + 1),
          condition: meta.condition,
          icon: meta.icon,
          humidity,
          windSpeed: Math.round(cur.windspeed),
          visibility: 10,
          uvIndex: uv,
          rainProbability: rainProb,
          forecast: forecastList,
        });
      }
    } catch (err) {
      console.error('Failed to fetch live weather:', err);
      setWeather(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadWeather();
  }, [loadWeather]);

  const getRoadCondition = (rain: number) => {
    if (rain > 60) return { label: 'Wet & Slippery', color: '#EF4444', icon: 'warning-outline' as IconName };
    if (rain > 30) return { label: 'Damp Roads', color: '#F59E0B', icon: 'rainy-outline' as IconName };
    return { label: 'Dry & Clear', color: '#10B981', icon: 'checkmark-circle-outline' as IconName };
  };

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color="#38BDF8" />
        <Text style={{ color: '#64748B', marginTop: 12, fontSize: 13, fontWeight: '500' }}>
          Detecting location & live weather…
        </Text>
      </View>
    );
  }

  if (!weather) {
    return (
      <View style={styles.container}>
        <StatusBar barStyle="light-content" backgroundColor="#050811" />
        <View style={[styles.header, { paddingTop: safeTop }]}>
          <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
          </TouchableOpacity>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.headerTitle}>Weather & Environment</Text>
            <Text style={styles.headerCity}>{cityName}</Text>
          </View>
        </View>
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 }}>
          <Ionicons name="location-outline" size={44} color="#F59E0B" />
          <Text style={{ fontSize: 17, fontWeight: '800', color: '#F8FAFC', marginTop: 10 }}>
            Location Permission Required
          </Text>
          <Text style={{ fontSize: 13, color: '#64748B', textAlign: 'center', marginTop: 6, lineHeight: 19 }}>
            {locMessage || 'Enable location access so AeroTwin AI can load live weather and road conditions for your current position.'}
          </Text>
          <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
            <TouchableOpacity
              style={{ backgroundColor: '#0284C7', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 10 }}
              onPress={() => setLocModalVisible(true)}
            >
              <Text style={{ color: '#FFFFFF', fontWeight: '700', fontSize: 13 }}>Set City / Fix GPS</Text>
            </TouchableOpacity>
          </View>
        </View>
        <LocationPickerModal
          visible={locModalVisible}
          currentLocation={resolvedLoc}
          onClose={() => setLocModalVisible(false)}
          onResolved={(loc) => loadWeather(loc)}
        />
      </View>
    );
  }

  const road = getRoadCondition(weather.rainProbability);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" backgroundColor="#050811" />

      {/* Header */}
      <View style={[styles.header, { paddingTop: safeTop }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={20} color="#F8FAFC" />
        </TouchableOpacity>
        <View style={{ flex: 1, marginLeft: 12 }}>
          <Text style={styles.headerTitle}>Weather & Environment</Text>
          <Text style={styles.headerCity}>{cityName}</Text>
        </View>
        <TouchableOpacity
          onPress={() => setLocModalVisible(true)}
          style={styles.backBtn}
        >
          <Ionicons name="locate-outline" size={18} color="#38BDF8" />
        </TouchableOpacity>
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {(locStatus !== 'granted' || resolvedLoc?.lowAccuracy) && (
          <GlassCard style={[styles.bannerCard, { backgroundColor: 'rgba(245, 158, 11, 0.14)', borderColor: 'rgba(245, 158, 11, 0.35)' }]} padding={12}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
              <Text style={{ flex: 1, fontSize: 12, color: '#92400E', fontWeight: '600' }}>
                {locMessage}
              </Text>
              <TouchableOpacity onPress={() => setLocModalVisible(true)}>
                <Text style={{ fontSize: 12, fontWeight: '800', color: '#FBBF24' }}>Fix City</Text>
              </TouchableOpacity>
            </View>
          </GlassCard>
        )}
        {/* Main Temperature Hero */}
        <GlassCard style={styles.heroCard} padding={20}>
          <View style={styles.heroRow}>
            <View>
              <Text style={styles.tempText}>{weather.temperature}°C</Text>
              <Text style={styles.conditionText}>{weather.condition}</Text>
              <Text style={styles.feelsLike}>Feels like {weather.feelsLike}°C</Text>
            </View>
            <View style={styles.weatherIconCircle}>
              <Ionicons name={weather.icon} size={48} color="#38BDF8" />
            </View>
          </View>
        </GlassCard>

        {/* Live Metrics Grid */}
        <View style={styles.metricsGrid}>
          {[
            { icon: 'water-outline', label: 'Humidity', value: `${weather.humidity}%` },
            { icon: 'flag-outline', label: 'Wind Speed', value: `${weather.windSpeed} km/h` },
            { icon: 'eye-outline', label: 'Visibility', value: `${weather.visibility} km` },
            { icon: 'sunny-outline', label: 'UV Index', value: `${weather.uvIndex} / 10` },
          ].map((item, i) => (
            <GlassCard key={i} style={styles.metricCard} padding={14}>
              <Ionicons name={item.icon as any} size={20} color="#38BDF8" style={{ marginBottom: 4 }} />
              <Text style={styles.metricVal}>{item.value}</Text>
              <Text style={styles.metricLbl}>{item.label}</Text>
            </GlassCard>
          ))}
        </View>

        {/* Rain Probability Banner */}
        <GlassCard style={styles.bannerCard} padding={16}>
          <View style={styles.bannerHeader}>
            <Ionicons name="rainy-outline" size={20} color="#38BDF8" />
            <Text style={styles.bannerTitle}>Rain Probability ({weather.rainProbability}%)</Text>
          </View>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, { width: `${weather.rainProbability}%` }]} />
          </View>
        </GlassCard>

        {/* Road Surface Index */}
        <GlassCard style={styles.bannerCard} padding={16}>
          <View style={styles.bannerHeader}>
            <Ionicons name={road.icon} size={20} color={road.color} />
            <Text style={styles.bannerTitle}>Road Surface Index: </Text>
            <Text style={[styles.bannerTitle, { color: road.color }]}>{road.label}</Text>
          </View>
        </GlassCard>

        {/* 5-Day Forecast */}
        <GlassCard style={styles.sectionCard} padding={16}>
          <Text style={styles.sectionTitle}>5-Day Live Forecast</Text>
          {weather.forecast.map((item, idx) => (
            <View key={idx} style={styles.forecastRow}>
              <Text style={styles.forecastDay}>{item.day}</Text>
              <Ionicons name={item.icon} size={18} color="#38BDF8" style={{ marginHorizontal: 12 }} />
              <Text style={styles.forecastRain}>{item.rain}% Rain</Text>
              <Text style={styles.forecastTemp}>{item.low}° / {item.high}°</Text>
            </View>
          ))}
        </GlassCard>

        {/* Vehicle Impact Analysis */}
        <GlassCard style={styles.sectionCard} padding={16}>
          <Text style={styles.sectionTitle}>Vehicle Telemetry Impact</Text>
          {[
            { icon: 'battery-charging-outline', label: 'Powertrain Range', impact: weather.rainProbability > 50 ? '-8% (rain)' : 'Optimal temp', color: '#F59E0B' },
            { icon: 'speedometer-outline', label: 'Fuel Economy', impact: weather.rainProbability > 50 ? '-10% (wet roads)' : 'Optimal', color: weather.rainProbability > 50 ? '#EF4444' : '#10B981' },
            { icon: 'aperture-outline', label: 'Tyre Friction', impact: weather.rainProbability > 50 ? 'Reduced grip' : 'Good grip', color: weather.rainProbability > 50 ? '#EF4444' : '#10B981' },
          ].map((item, i) => (
            <View key={i} style={styles.impactRow}>
              <Ionicons name={item.icon as any} size={18} color={item.color} style={{ marginRight: 10 }} />
              <Text style={styles.impactLabel}>{item.label}</Text>
              <Text style={[styles.impactVal, { color: item.color }]}>{item.impact}</Text>
            </View>
          ))}
        </GlassCard>
      </ScrollView>

      <LocationPickerModal
        visible={locModalVisible}
        currentLocation={resolvedLoc}
        onClose={() => setLocModalVisible(false)}
        onResolved={(loc) => loadWeather(loc)}
      />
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
    paddingTop: Platform.OS === 'web' ? 16 : 45,
    paddingBottom: 12,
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
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  headerCity: {
    fontSize: 12,
    color: '#38BDF8',
    fontWeight: '600',
  },
  scroll: {
    paddingHorizontal: 20,
    paddingTop: 14,
    paddingBottom: 40,
    maxWidth: 640,
    alignSelf: 'center',
    width: '100%',
  },
  heroCard: {
    marginBottom: 14,
  },
  heroRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  tempText: {
    fontSize: 42,
    fontWeight: '800',
    color: '#F8FAFC',
    letterSpacing: -1,
  },
  conditionText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#38BDF8',
  },
  feelsLike: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  weatherIconCircle: {
    width: 72,
    height: 72,
    borderRadius: 20,
    backgroundColor: 'rgba(14, 165, 233, 0.14)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(56, 189, 248, 0.34)',
  },
  metricsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 14,
  },
  metricCard: {
    width: '48%',
  },
  metricVal: {
    fontSize: 16,
    fontWeight: '800',
    color: '#F8FAFC',
  },
  metricLbl: {
    fontSize: 11,
    color: '#64748B',
    marginTop: 2,
  },
  bannerCard: {
    marginBottom: 14,
  },
  bannerHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  bannerTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  progressTrack: {
    height: 8,
    backgroundColor: '#E2E8F0',
    borderRadius: 4,
    marginTop: 10,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    backgroundColor: '#0284C7',
    borderRadius: 4,
  },
  sectionCard: {
    marginBottom: 14,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#F8FAFC',
    marginBottom: 10,
  },
  forecastRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  forecastDay: {
    width: 80,
    fontSize: 13,
    fontWeight: '600',
    color: '#F8FAFC',
  },
  forecastRain: {
    flex: 1,
    fontSize: 12,
    color: '#64748B',
  },
  forecastTemp: {
    fontSize: 13,
    fontWeight: '700',
    color: '#F8FAFC',
  },
  impactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(148, 163, 184, 0.16)',
  },
  impactLabel: {
    flex: 1,
    fontSize: 13,
    color: '#94A3B8',
  },
  impactVal: {
    fontSize: 13,
    fontWeight: '700',
  },
});
