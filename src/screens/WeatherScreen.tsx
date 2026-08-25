import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, StatusBar, ActivityIndicator, Platform } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Radius, Typography } from '../theme';
import GlassCard from '../components/GlassCard';

function getWeatherMeta(code: number) {
  // WMO Weather interpretation codes (http://open-meteo.com/en/docs)
  if (code === 0) return { condition: 'Clear Sky', icon: '☀️' };
  if (code >= 1 && code <= 3) return { condition: 'Partly Cloudy', icon: '⛅' };
  if (code >= 45 && code <= 48) return { condition: 'Foggy', icon: '🌫️' };
  if (code >= 51 && code <= 67) return { condition: 'Rainy', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { condition: 'Snowy', icon: '❄️' };
  if (code >= 80 && code <= 82) return { condition: 'Showers', icon: '🌦️' };
  if (code >= 95) return { condition: 'Thunderstorm', icon: '⛈️' };
  return { condition: 'Fair Weather', icon: '🌤️' };
}

export default function WeatherScreen({ navigation }: any) {
  const [loading, setLoading] = useState(true);
  const [cityName, setCityName] = useState('Locating…');
  const [weather, setWeather] = useState({
    weathercode: 0,
    temperature: 28,
    feelsLike: 30,
    condition: 'Partly Cloudy',
    icon: '⛅',
    humidity: 65,
    windSpeed: 12,
    visibility: 10,
    uvIndex: 6,
    rainProbability: 25,
    sunrise: '06:15 AM',
    sunset: '06:45 PM',
    forecast: [
      { day: 'Today', icon: '⛅', rain: 25, low: 22, high: 30 },
      { day: 'Tomorrow', icon: '🌧️', rain: 60, low: 21, high: 28 },
      { day: 'Wed', icon: '☀️', rain: 10, low: 23, high: 31 },
      { day: 'Thu', icon: '⛅', rain: 20, low: 22, high: 29 },
      { day: 'Fri', icon: '⛈️', rain: 80, low: 20, high: 27 },
    ],
  });

  useEffect(() => {
    (async () => {
      try {
        let lat = 13.0827; // Default Chennai coordinates
        let lon = 80.2707;
        let city = 'Chennai, India';

        if (Platform.OS === 'web') {
          if (navigator.geolocation) {
            await new Promise<void>((resolve) => {
              navigator.geolocation.getCurrentPosition(
                (pos) => {
                  lat = pos.coords.latitude;
                  lon = pos.coords.longitude;
                  resolve();
                },
                () => resolve(),
                { timeout: 5000 }
              );
            });
          }
        } else {
          const ExpoLocation = await import('expo-location');
          const { status } = await ExpoLocation.requestForegroundPermissionsAsync();
          if (status === 'granted') {
            const loc = await ExpoLocation.getCurrentPositionAsync({ accuracy: ExpoLocation.Accuracy.Balanced });
            lat = loc.coords.latitude;
            lon = loc.coords.longitude;
          }
        }

        // Reverse Geocode
        try {
          const geoRes = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lon}&zoom=10`);
          const geoData = await geoRes.json();
          const name = geoData?.address?.city || geoData?.address?.town || geoData?.address?.state || 'Your Location';
          city = name;
        } catch {}

        setCityName(city);

        // Fetch Live Weather from Open-Meteo
        const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=relative_humidity_2m,precipitation_probability,windspeed_10m,uv_index&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weathercode&timezone=auto`;
        const res = await fetch(url);
        const data = await res.json();

        if (data?.current_weather) {
          const cur = data.current_weather;
          const meta = getWeatherMeta(cur.weathercode || 0);
          const humidity = data?.hourly?.relative_humidity_2m?.[0] ?? 65;
          const rainProb = data?.hourly?.precipitation_probability?.[0] ?? data?.daily?.precipitation_probability_max?.[0] ?? 20;
          const uv = data?.hourly?.uv_index?.[0] ? Math.round(data.hourly.uv_index[0]) : 6;

          // Forecast mapping
          const days = ['Today', 'Tomorrow', 'Day 3', 'Day 4', 'Day 5'];
          const daily = data?.daily || {};
          const forecastList = (daily.time || []).slice(0, 5).map((_: string, idx: number) => {
            const dayMeta = getWeatherMeta(daily.weathercode?.[idx] || 0);
            return {
              day: idx === 0 ? 'Today' : idx === 1 ? 'Tomorrow' : `Day ${idx + 1}`,
              icon: dayMeta.icon,
              rain: daily.precipitation_probability_max?.[idx] ?? 20,
              low: Math.round(daily.temperature_2m_min?.[idx] ?? 22),
              high: Math.round(daily.temperature_2m_max?.[idx] ?? 30),
            };
          });

          setWeather({
            weathercode: cur.weathercode || 0,
            temperature: Math.round(cur.temperature),
            feelsLike: Math.round(cur.temperature + 2),
            condition: meta.condition,
            icon: meta.icon,
            humidity,
            windSpeed: Math.round(cur.windspeed),
            visibility: 10,
            uvIndex: uv,
            rainProbability: rainProb,
            sunrise: '06:15 AM',
            sunset: '06:45 PM',
            forecast: forecastList.length > 0 ? forecastList : weather.forecast,
          });
        }
      } catch (err) {
        console.error('Live weather fetch error:', err);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const getRoadCondition = (rain: number) => {
    if (rain > 60) return { label: 'Wet & Slippery', color: Colors.danger, icon: '⚠️' };
    if (rain > 30) return { label: 'Damp Roads', color: Colors.warning, icon: '🌧️' };
    return { label: 'Dry & Clear', color: Colors.success, icon: '✅' };
  };

  const road = getRoadCondition(weather.rainProbability);

  if (loading) {
    return (
      <View style={[styles.container, { justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <LinearGradient colors={['#0B1220', '#0F2744']} style={styles.hero}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Ionicons name="arrow-back" size={22} color={Colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.cityName}>{cityName}</Text>
        <Text style={styles.bigIcon}>{weather.icon}</Text>
        <Text style={styles.bigTemp}>{weather.temperature}°C</Text>
        <Text style={styles.condition}>{weather.condition}</Text>
        <Text style={styles.feelsLike}>Feels like {weather.feelsLike}°C</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        {/* Stats Grid */}
        <View style={styles.statsGrid}>
          {[
            { icon: '💧', label: 'Humidity', value: `${weather.humidity}%` },
            { icon: '💨', label: 'Wind Speed', value: `${weather.windSpeed} km/h` },
            { icon: '👁️', label: 'Visibility', value: `${weather.visibility} km` },
            { icon: '☀️', label: 'UV Index', value: `${weather.uvIndex} / 10` },
            { icon: '🌅', label: 'Sunrise', value: weather.sunrise },
            { icon: '🌇', label: 'Sunset', value: weather.sunset },
          ].map(({ icon, label, value }) => (
            <GlassCard key={label} style={styles.statCell} padding={14}>
              <Text style={styles.statIcon}>{icon}</Text>
              <Text style={styles.statValue}>{value}</Text>
              <Text style={styles.statLabel}>{label}</Text>
            </GlassCard>
          ))}
        </View>

        {/* Rain Probability */}
        <GlassCard style={styles.rainCard}>
          <View style={styles.rainHeader}>
            <Text style={styles.sectionTitle}>🌧️ Rain Probability</Text>
            <Text style={[styles.rainPct, { color: weather.rainProbability > 50 ? Colors.danger : Colors.success }]}>
              {weather.rainProbability}%
            </Text>
          </View>
          <View style={styles.rainTrack}>
            <View style={[styles.rainFill, {
              width: `${weather.rainProbability}%` as any,
              backgroundColor: weather.rainProbability > 50 ? Colors.danger : Colors.secondary,
            }]} />
          </View>
          {weather.rainProbability > 40 && (
            <View style={styles.alertBanner}>
              <Text style={styles.alertText}>⚠️ Rain likely. Check trip readiness before travel.</Text>
            </View>
          )}
        </GlassCard>

        {/* Road Conditions */}
        <GlassCard style={styles.roadCard}>
          <Text style={styles.sectionTitle}>🛣️ Road Conditions</Text>
          <View style={styles.roadRow}>
            <Text style={styles.roadIcon}>{road.icon}</Text>
            <View>
              <Text style={[styles.roadLabel, { color: road.color }]}>{road.label}</Text>
              <Text style={styles.roadDesc}>Based on live GPS weather forecast</Text>
            </View>
          </View>
        </GlassCard>

        {/* 5-Day Forecast */}
        <GlassCard style={styles.forecastCard}>
          <Text style={styles.sectionTitle}>📅 5-Day Live Forecast</Text>
          {weather.forecast.map((day) => (
            <View key={day.day} style={styles.forecastRow}>
              <Text style={styles.forecastDay}>{day.day}</Text>
              <Text style={styles.forecastIcon}>{day.icon}</Text>
              <View style={styles.rainBar}>
                <View style={[styles.rainMini, { width: `${day.rain}%` as any }]} />
              </View>
              <Text style={styles.forecastRain}>{day.rain}%</Text>
              <Text style={styles.forecastTemp}>{day.low}° / <Text style={{ color: Colors.primary }}>{day.high}°</Text></Text>
            </View>
          ))}
        </GlassCard>

        {/* Impact on Vehicle */}
        <GlassCard style={[styles.impactCard, { marginBottom: 100 }]}>
          <Text style={styles.sectionTitle}>🚗 Weather Impact on Vehicle</Text>
          {[
            { icon: '🔋', label: 'Battery Range', impact: weather.rainProbability > 50 ? '-8% (heavy rain)' : '-3% (optimal temp)', color: Colors.warning },
            { icon: '⛽', label: 'Fuel Efficiency', impact: weather.rainProbability > 50 ? '-10% (wet roads)' : 'Optimal', color: weather.rainProbability > 50 ? Colors.danger : Colors.success },
            { icon: '🛞', label: 'Tyre Grip', impact: weather.rainProbability > 50 ? '-20% (slippery)' : 'Good grip', color: weather.rainProbability > 50 ? Colors.danger : Colors.success },
            { icon: '👁️', label: 'Visibility', impact: weather.weathercode >= 51 ? 'Reduced' : 'Clear', color: Colors.warning },
          ].map(({ icon, label, impact, color }) => (
            <View key={label} style={styles.impactRow}>
              <Text style={styles.impactIcon}>{icon}</Text>
              <Text style={styles.impactLabel}>{label}</Text>
              <Text style={[styles.impactVal, { color }]}>{impact}</Text>
            </View>
          ))}
        </GlassCard>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.background },
  hero: { paddingHorizontal: 24, paddingTop: 54, paddingBottom: 30, alignItems: 'center' },
  backBtn: { position: 'absolute', top: 54, left: 20, width: 38, height: 38, borderRadius: 19, backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)', alignItems: 'center', justifyContent: 'center' },
  cityName: { ...Typography.caption, color: Colors.secondary, fontWeight: '600', letterSpacing: 2, textTransform: 'uppercase', marginBottom: 4 },
  bigIcon: { fontSize: 80, marginVertical: 8 },
  bigTemp: { fontSize: 64, fontWeight: '800', color: Colors.textPrimary, letterSpacing: -2 },
  condition: { ...Typography.h3, color: Colors.textSecondary, marginTop: 4 },
  feelsLike: { ...Typography.caption, color: Colors.textMuted, marginTop: 4 },
  scroll: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 100 },
  statsGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 16 },
  statCell: { width: '30.5%', alignItems: 'center' },
  statIcon: { fontSize: 22, marginBottom: 4 },
  statValue: { ...Typography.bodyBold, color: Colors.textPrimary },
  statLabel: { ...Typography.tiny, color: Colors.textSecondary, marginTop: 2 },
  rainCard: { marginBottom: 12 },
  rainHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 },
  sectionTitle: { ...Typography.h4, color: Colors.textPrimary, marginBottom: 12 },
  rainPct: { fontSize: 20, fontWeight: '800' },
  rainTrack: { height: 8, backgroundColor: Colors.cardLight, borderRadius: 4, overflow: 'hidden', marginBottom: 10 },
  rainFill: { height: 8, borderRadius: 4 },
  alertBanner: { backgroundColor: Colors.warning + '20', padding: 10, borderRadius: Radius.md },
  alertText: { ...Typography.caption, color: Colors.warning, fontWeight: '600' },
  roadCard: { marginBottom: 12 },
  roadRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  roadIcon: { fontSize: 32 },
  roadLabel: { ...Typography.h4, fontWeight: '700' },
  roadDesc: { ...Typography.caption, color: Colors.textSecondary },
  forecastCard: { marginBottom: 12 },
  forecastRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  forecastDay: { ...Typography.captionBold, color: Colors.textSecondary, width: 60 },
  forecastIcon: { fontSize: 20, width: 30 },
  rainBar: { flex: 1, height: 4, backgroundColor: Colors.cardLight, borderRadius: 2, marginHorizontal: 8, overflow: 'hidden' },
  rainMini: { height: 4, backgroundColor: Colors.secondary, borderRadius: 2 },
  forecastRain: { ...Typography.tiny, color: Colors.secondary, width: 30, textAlign: 'right' },
  forecastTemp: { ...Typography.captionBold, color: Colors.textSecondary, width: 70, textAlign: 'right' },
  impactCard: {},
  impactRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  impactIcon: { fontSize: 20, width: 32 },
  impactLabel: { flex: 1, ...Typography.body, color: Colors.textSecondary },
  impactVal: { ...Typography.captionBold },
});
