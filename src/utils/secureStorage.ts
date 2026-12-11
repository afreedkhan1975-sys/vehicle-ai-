import { Platform } from 'react-native';
import * as SecureStore from 'expo-secure-store';

const ACCESS_KEY = 'aerotwin_access_token';
const REFRESH_KEY = 'aerotwin_refresh_token';
const USER_KEY = 'aerotwin_auth_user';
const REMEMBER_KEY = 'aerotwin_remember_me';

// In-memory store for non-persistent sessions (rememberMe = false on mobile)
let memoryAccessToken: string | null = null;
let memoryRefreshToken: string | null = null;
let memoryUserJson: string | null = null;

async function setPersistedItem(key: string, value: string, persistent: boolean): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (persistent && typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
        if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
      } else if (typeof sessionStorage !== 'undefined') {
        sessionStorage.setItem(key, value);
        if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      }
    } catch {}
    return;
  }

  if (persistent) {
    await SecureStore.setItemAsync(key, value);
  }
}

async function getPersistedItem(key: string): Promise<string | null> {
  if (Platform.OS === 'web') {
    try {
      return (
        (typeof sessionStorage !== 'undefined' ? sessionStorage.getItem(key) : null) ||
        (typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null)
      );
    } catch {
      return null;
    }
  }
  try {
    return await SecureStore.getItemAsync(key);
  } catch {
    return null;
  }
}

async function removePersistedItem(key: string): Promise<void> {
  if (Platform.OS === 'web') {
    try {
      if (typeof localStorage !== 'undefined') localStorage.removeItem(key);
      if (typeof sessionStorage !== 'undefined') sessionStorage.removeItem(key);
    } catch {}
    return;
  }
  try {
    await SecureStore.deleteItemAsync(key);
  } catch {}
}

export async function getAccessToken(): Promise<string | null> {
  if (memoryAccessToken) return memoryAccessToken;
  const stored = await getPersistedItem(ACCESS_KEY);
  if (stored) memoryAccessToken = stored;
  return stored;
}

export async function getRefreshToken(): Promise<string | null> {
  if (memoryRefreshToken) return memoryRefreshToken;
  const stored = await getPersistedItem(REFRESH_KEY);
  if (stored) memoryRefreshToken = stored;
  return stored;
}

export async function getStoredUserJson(): Promise<string | null> {
  if (memoryUserJson) return memoryUserJson;
  return getPersistedItem(USER_KEY);
}

export async function getRememberPreference(): Promise<boolean> {
  const val = await getPersistedItem(REMEMBER_KEY);
  return val !== 'false';
}

export async function saveAuthSession(params: {
  token: string;
  refreshToken: string;
  user: any;
  rememberMe: boolean;
}): Promise<void> {
  memoryAccessToken = params.token;
  memoryRefreshToken = params.refreshToken;
  memoryUserJson = JSON.stringify(params.user);

  if (!params.rememberMe && Platform.OS !== 'web') {
    // Ephemeral session on mobile: clear any previous persisted tokens
    await clearAuthSession(true);
    memoryAccessToken = params.token;
    memoryRefreshToken = params.refreshToken;
    memoryUserJson = JSON.stringify(params.user);
    return;
  }

  await Promise.all([
    setPersistedItem(ACCESS_KEY, params.token, params.rememberMe),
    setPersistedItem(REFRESH_KEY, params.refreshToken, params.rememberMe),
    setPersistedItem(USER_KEY, memoryUserJson, params.rememberMe),
    setPersistedItem(REMEMBER_KEY, String(params.rememberMe), params.rememberMe),
  ]);
}

export async function updateAccessAndRefreshTokens(params: {
  token: string;
  refreshToken: string;
  rememberMe?: boolean;
}): Promise<void> {
  memoryAccessToken = params.token;
  memoryRefreshToken = params.refreshToken;
  const persist = params.rememberMe ?? (await getRememberPreference());
  if (!persist && Platform.OS !== 'web') return;
  await Promise.all([
    setPersistedItem(ACCESS_KEY, params.token, persist),
    setPersistedItem(REFRESH_KEY, params.refreshToken, persist),
  ]);
}

export async function updateStoredUser(user: any): Promise<void> {
  memoryUserJson = JSON.stringify(user);
  const persist = await getRememberPreference();
  if (!persist && Platform.OS !== 'web') return;
  await setPersistedItem(USER_KEY, memoryUserJson, persist);
}

export async function clearAuthSession(keepMemory = false): Promise<void> {
  if (!keepMemory) {
    memoryAccessToken = null;
    memoryRefreshToken = null;
    memoryUserJson = null;
  }
  await Promise.all([
    removePersistedItem(ACCESS_KEY),
    removePersistedItem(REFRESH_KEY),
    removePersistedItem(USER_KEY),
    removePersistedItem(REMEMBER_KEY),
    // Clean legacy AsyncStorage keys if present
    (async () => {
      try {
        const AsyncStorage = require('@react-native-async-storage/async-storage').default;
        await AsyncStorage.removeItem('auth_token');
        await AsyncStorage.removeItem('auth_user');
      } catch {}
    })(),
  ]);
}
