import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { Platform } from 'react-native';

// Auth
import { AuthProvider, useAuth } from '../context/AuthContext';

// Auth Screens
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import OTPScreen from '../screens/OTPScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';

// Main Tab Screens
import HomeScreen from '../screens/HomeScreen';
import GarageScreen from '../screens/GarageScreen';
import TripsScreen from '../screens/TripsScreen';
import AnalyticsScreen from '../screens/AnalyticsScreen';
import ProfileScreen from '../screens/ProfileScreen';

// Stack / Modal Screens
import AddVehicleScreen from '../screens/AddVehicleScreen';
import VehicleDetailScreen from '../screens/VehicleDetailScreen';
import VehicleFormScreen from '../screens/VehicleFormScreen';
import TripPlannerScreen from '../screens/TripPlannerScreen';
import AIResultScreen from '../screens/AIResultScreen';
import FuelCostScreen from '../screens/FuelCostScreen';
import WeatherScreen from '../screens/WeatherScreen';
import NotificationsScreen from '../screens/NotificationsScreen';
import DigitalTwinScreen from '../screens/DigitalTwinScreen';
import HistoryScreen from '../screens/HistoryScreen';
import ScanScreen from '../screens/ScanScreen';
import ScanLoadingScreen from '../screens/ScanLoadingScreen';
import ResultScreen from '../screens/ResultScreen';
import MaintenanceScreen from '../screens/MaintenanceScreen';
import AIChatScreen from '../screens/AIChatScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

type TabIconName = React.ComponentProps<typeof Ionicons>['name'];

const TAB_SCREENS: Array<{
  name: string;
  component: React.ComponentType<any>;
  label: string;
  icon: TabIconName;
  activeIcon: TabIconName;
}> = [
  { name: 'Home', component: HomeScreen, label: 'Dashboard', icon: 'home-outline', activeIcon: 'home' },
  { name: 'Garage', component: GarageScreen, label: 'Garage', icon: 'car-outline', activeIcon: 'car' },
  { name: 'Trips', component: TripsScreen, label: 'Trips', icon: 'map-outline', activeIcon: 'map' },
  { name: 'Analytics', component: AnalyticsScreen, label: 'Analytics', icon: 'bar-chart-outline', activeIcon: 'bar-chart' },
  { name: 'Profile', component: ProfileScreen, label: 'Profile', icon: 'person-outline', activeIcon: 'person' },
];

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarStyle: {
          backgroundColor: Colors.tabBackground,
          borderTopColor: Colors.glassBorder,
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 85 : 64,
          paddingBottom: Platform.OS === 'ios' ? 24 : 10,
          paddingTop: 8,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: Colors.tabActive,
        tabBarInactiveTintColor: Colors.tabInactive,
        tabBarLabelStyle: { fontSize: 10, fontWeight: '600', marginTop: 2 },
        tabBarIcon: ({ focused, color }) => {
          const screen = TAB_SCREENS.find((s) => s.name === route.name);
          const iconName = focused ? screen?.activeIcon : screen?.icon;
          return (
            <View style={{
              alignItems: 'center', justifyContent: 'center',
              width: 36, height: 28, borderRadius: 14,
              backgroundColor: focused ? Colors.tabActive + '20' : 'transparent',
            }}>
              <Ionicons name={iconName ?? 'home'} size={20} color={color} />
            </View>
          );
        },
      })}
    >
      {TAB_SCREENS.map(({ name, component, label }) => (
        <Tab.Screen key={name} name={name} component={component} options={{ tabBarLabel: label }} />
      ))}
    </Tab.Navigator>
  );
}

// ─── Loading Screen shown during token validation ─────────────────────────────
function LoadingScreen() {
  return (
    <View style={styles.loadingContainer}>
      <ActivityIndicator size="large" color={Colors.primary} />
    </View>
  );
}

// ─── Root navigator that reacts to auth state ─────────────────────────────────
function RootNavigator() {
  const { isLoading } = useAuth();

  if (isLoading) return <LoadingScreen />;

  return (
    <Stack.Navigator screenOptions={{ headerShown: false }} initialRouteName="Splash">

      {/* ── Auth Screens ── */}
      <Stack.Screen name="Splash" component={SplashScreen} />
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="OTP" component={OTPScreen} />
      <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />

      {/* ── Main App (Bottom Tabs) ── */}
      <Stack.Screen name="Main" component={MainTabs} />

      {/* ── Vehicle Screens ── */}
      <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
      <Stack.Screen name="VehicleDetail" component={VehicleDetailScreen} />
      <Stack.Screen name="Form" component={VehicleFormScreen} />

      {/* ── Trip / AI Screens ── */}
      <Stack.Screen name="TripPlanner" component={TripPlannerScreen} />
      <Stack.Screen name="AIResult" component={AIResultScreen} options={{ animation: 'slide_from_bottom' }} />

      {/* ── Utility Screens ── */}
      <Stack.Screen name="FuelCost" component={FuelCostScreen} />
      <Stack.Screen name="Weather" component={WeatherScreen} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} />
      <Stack.Screen name="DigitalTwin" component={DigitalTwinScreen} />
      <Stack.Screen name="History" component={HistoryScreen} />

      {/* ── Maintenance & AI Chat ── */}
      <Stack.Screen name="Maintenance" component={MaintenanceScreen} />
      <Stack.Screen name="AIChat" component={AIChatScreen} />

      {/* ── Scan Flow ── */}
      <Stack.Screen name="Scan" component={ScanScreen} />
      <Stack.Screen name="ScanLoading" component={ScanLoadingScreen} />
      <Stack.Screen name="Result" component={ResultScreen} />

    </Stack.Navigator>
  );
}

// ─── App Navigator (with AuthProvider wrapping everything) ────────────────────
export default function AppNavigator() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#0B1220',
  },
});