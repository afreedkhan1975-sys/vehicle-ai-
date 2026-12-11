import React from 'react';
import { View, ActivityIndicator, StyleSheet } from 'react-native';
import { NavigationContainer, createNavigationContainerRef, DarkTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';

export const navigationRef = createNavigationContainerRef<any>();

export function resetRoot(name: string, params?: any) {
  if (navigationRef.isReady()) {
    navigationRef.reset({
      index: 0,
      routes: [{ name, params }],
    });
  }
}
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../theme/colors';
import { Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Auth
import { AuthProvider, useAuth } from '../context/AuthContext';

// Auth Screens
import SplashScreen from '../screens/SplashScreen';
import LoginScreen from '../screens/LoginScreen';
import RegisterScreen from '../screens/RegisterScreen';
import OTPScreen from '../screens/OTPScreen';
import ForgotPasswordScreen from '../screens/ForgotPasswordScreen';
import ResetPasswordScreen from '../screens/ResetPasswordScreen';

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
import StationFinderScreen from '../screens/StationFinderScreen';
import DocumentLockerScreen from '../screens/DocumentLockerScreen';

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
  const insets = useSafeAreaInsets();
  const bottomPad = Platform.OS === 'web' ? 10 : Math.max(insets.bottom, 10);
  const tabHeight = 56 + bottomPad;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: '#070C18',
          borderTopColor: 'rgba(56, 189, 248, 0.22)',
          borderTopWidth: 1,
          height: tabHeight + 4,
          paddingBottom: bottomPad,
          paddingTop: 8,
          elevation: 16,
          shadowColor: '#000000',
          shadowOpacity: 0.45,
          shadowRadius: 18,
        },
        tabBarActiveTintColor: Colors.tabActive,
        tabBarInactiveTintColor: Colors.tabInactive,
        tabBarLabelStyle: { fontSize: 10.5, fontWeight: '700', marginTop: 2, letterSpacing: 0.2 },
        tabBarIcon: ({ focused, color }) => {
          const screen = TAB_SCREENS.find((s) => s.name === route.name);
          const iconName = focused ? screen?.activeIcon : screen?.icon;
          return (
            <View style={{
              alignItems: 'center', justifyContent: 'center',
              width: 44, height: 28, borderRadius: 14,
              backgroundColor: focused ? 'rgba(56, 189, 248, 0.16)' : 'transparent',
              borderWidth: focused ? 1 : 0,
              borderColor: focused ? 'rgba(56, 189, 248, 0.38)' : 'transparent',
            }}>
              <Ionicons name={iconName ?? 'home'} size={19} color={color} />
            </View>
          );
        },
      })}
    >
      {TAB_SCREENS.map(({ name, component, label }) => (
        <Tab.Screen
          key={name}
          name={name}
          component={component}
          options={{ tabBarLabel: label, title: `${label} · AeroTwin AI` }}
        />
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

// ─── Root navigator that strictly gates routes on auth state ────────────────
function RootNavigator() {
  const { isLoading, token } = useAuth();
  const hasBootedRef = React.useRef(false);

  React.useEffect(() => {
    if (!isLoading) {
      hasBootedRef.current = true;
    }
  }, [isLoading]);

  if (isLoading) return <LoadingScreen />;

  if (!token) {
    return (
      <Stack.Navigator
        screenOptions={{ headerShown: false, title: 'AeroTwin AI' }}
        initialRouteName={hasBootedRef.current ? 'Login' : 'Splash'}
      >
        <Stack.Screen name="Splash" component={SplashScreen} />
        <Stack.Screen name="Login" component={LoginScreen} />
        <Stack.Screen name="Register" component={RegisterScreen} />
        <Stack.Screen name="OTP" component={OTPScreen} />
        <Stack.Screen name="ForgotPassword" component={ForgotPasswordScreen} />
        <Stack.Screen name="ResetPassword" component={ResetPasswordScreen} />
      </Stack.Navigator>
    );
  }

  return (
    <Stack.Navigator screenOptions={{ headerShown: false, title: 'AeroTwin AI' }} initialRouteName="Main">
      {/* ── Main App (Bottom Tabs) ── */}
      <Stack.Screen name="Main" component={MainTabs} />
      <Stack.Screen name="OTP" component={OTPScreen} />

      {/* ── Vehicle Screens ── */}
      <Stack.Screen name="AddVehicle" component={AddVehicleScreen} />
      <Stack.Screen name="VehicleDetail" component={VehicleDetailScreen} />
      <Stack.Screen name="Form" component={VehicleFormScreen} />

      {/* ── Trip / AI Screens ── */}
      <Stack.Screen name="TripPlanner" component={TripPlannerScreen} />
      <Stack.Screen name="AIResult" component={AIResultScreen} options={{ animation: 'slide_from_bottom' }} />

      {/* ── Utilities, EV Stations & Doc Locker ── */}
      <Stack.Screen name="FuelCost" component={FuelCostScreen} />
      <Stack.Screen name="StationFinder" component={StationFinderScreen} />
      <Stack.Screen name="DocumentLocker" component={DocumentLockerScreen} />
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

const linking = {
  prefixes: ['aerotwin://', 'http://localhost:8081'],
  config: {
    screens: {
      Login: 'Login',
      Register: 'Register',
      ForgotPassword: 'ForgotPassword',
      ResetPassword: 'ResetPassword',
      OTP: 'OTP',
      Main: '',
      DigitalTwin: {
        path: 'DigitalTwin',
        stringify: { vehicle: () => '' },
      },
      VehicleDetail: {
        path: 'VehicleDetail/:id?',
        stringify: { vehicle: () => '' },
      },
      Result: {
        path: 'Result/:scanId?',
        stringify: { report: () => '', scanId: (v: any) => (v ? String(v) : '') },
      },
      AIResult: {
        path: 'AIResult',
        stringify: { result: () => '' },
      },
      History: 'History',
      Scan: 'Scan',
      StationFinder: 'StationFinder',
      DocumentLocker: 'DocumentLocker',
    },
  },
};

const cockpitNavTheme = {
  ...DarkTheme,
  colors: {
    ...DarkTheme.colors,
    background: '#050811',
    card: '#070C18',
    text: '#F8FAFC',
    border: 'rgba(148, 163, 184, 0.16)',
    primary: '#38BDF8',
    notification: '#EF4444',
  },
};

// ─── App Navigator (with AuthProvider wrapping everything) ────────────────────
export default function AppNavigator() {
  return (
    <AuthProvider>
      <NavigationContainer ref={navigationRef} linking={linking} theme={cockpitNavTheme}>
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