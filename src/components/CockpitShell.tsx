import { useWindowDimensions, Platform } from 'react-native';

export function useCockpitLayout() {
  const { width, height } = useWindowDimensions();
  const isWeb = Platform.OS === 'web';
  const isWide = isWeb && width >= 920;
  const isTablet = width >= 720;
  const containerMaxWidth = isWide ? 1120 : 680;
  return {
    width,
    height,
    isWeb,
    isWide,
    isTablet,
    containerMaxWidth,
  };
}
