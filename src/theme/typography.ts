import { StyleSheet, Platform } from 'react-native';

const FONT_FAMILY = Platform.OS === 'web' 
  ? 'Outfit, system-ui, -apple-system, sans-serif' 
  : 'System';

export const Typography = StyleSheet.create({
  heroTitle: {
    fontFamily: FONT_FAMILY,
    fontSize: 34,
    fontWeight: '800',
    letterSpacing: -0.8,
    lineHeight: 42,
  },
  h1: {
    fontFamily: FONT_FAMILY,
    fontSize: 28,
    fontWeight: '700',
    letterSpacing: -0.5,
    lineHeight: 36,
  },
  h2: {
    fontFamily: FONT_FAMILY,
    fontSize: 22,
    fontWeight: '700',
    letterSpacing: -0.3,
    lineHeight: 28,
  },
  h3: {
    fontFamily: FONT_FAMILY,
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: -0.1,
    lineHeight: 24,
  },
  h4: {
    fontFamily: FONT_FAMILY,
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0,
    lineHeight: 20,
  },
  body: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    fontWeight: '400',
    lineHeight: 22,
    letterSpacing: 0,
  },
  bodyBold: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 22,
    letterSpacing: 0,
  },
  caption: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: '400',
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  captionBold: {
    fontFamily: FONT_FAMILY,
    fontSize: 12,
    fontWeight: '600',
    lineHeight: 18,
    letterSpacing: 0.1,
  },
  tiny: {
    fontFamily: FONT_FAMILY,
    fontSize: 10,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  label: {
    fontFamily: FONT_FAMILY,
    fontSize: 13,
    fontWeight: '500',
    letterSpacing: 0.2,
  },
  button: {
    fontFamily: FONT_FAMILY,
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  score: {
    fontFamily: FONT_FAMILY,
    fontSize: 48,
    fontWeight: '800',
    letterSpacing: -1,
  },
  metric: {
    fontFamily: FONT_FAMILY,
    fontSize: 24,
    fontWeight: '700',
    letterSpacing: -0.3,
  },
});

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  section: 40,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  full: 999,
};

export const Shadow = {
  small: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 4,
    elevation: 3,
  },
  medium: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  large: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 12,
  },
  glow: (color: string) => ({
    shadowColor: color,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.5,
    shadowRadius: 12,
    elevation: 8,
  }),
};
