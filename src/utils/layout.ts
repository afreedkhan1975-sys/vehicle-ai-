import { Platform, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/**
 * Returns safe top padding that respects iOS notches/Dynamic Island
 * and Android edge-to-edge status bars without hardcoding magic numbers.
 */
export function useSafeTop(extra = 10): number {
  const insets = useSafeAreaInsets();
  if (Platform.OS === 'web') return 18;
  const topInset = insets.top > 0 ? insets.top : (StatusBar.currentHeight ?? 28);
  return topInset + extra;
}
