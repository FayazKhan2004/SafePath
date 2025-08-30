import { useColorScheme } from 'react-native';

// Color Palette
export const Colors = {
  // Primary Colors
  primary: {
    50: '#eff6ff',
    100: '#dbeafe',
    200: '#bfdbfe',
    300: '#93c5fd',
    400: '#60a5fa',
    500: '#3b82f6',
    600: '#2563eb',
    700: '#1d4ed8',
    800: '#1e40af',
    900: '#1e3a8a',
  },
  
  // Safety Colors
  safety: {
    high: '#10b981',
    medium: '#f59e0b',
    low: '#ef4444',
    critical: '#dc2626',
  },
  
  // Semantic Colors
  success: '#10b981',
  warning: '#f59e0b',
  error: '#ef4444',
  info: '#3b82f6',
  
  // Grayscale
  gray: {
    50: '#f9fafb',
    100: '#f3f4f6',
    200: '#e5e7eb',
    300: '#d1d5db',
    400: '#9ca3af',
    500: '#6b7280',
    600: '#4b5563',
    700: '#374151',
    800: '#1f2937',
    900: '#111827',
  },
  
  // Special
  white: '#ffffff',
  black: '#000000',
  transparent: 'transparent',
};

// Light Theme
export const lightTheme = {
  background: Colors.white,
  surface: Colors.gray[50],
  card: Colors.white,
  text: {
    primary: Colors.gray[900],
    secondary: Colors.gray[600],
    disabled: Colors.gray[400],
  },
  border: Colors.gray[200],
  shadow: Colors.gray[300],
  tint: Colors.primary[600],
  tabBar: {
    background: Colors.white,
    active: Colors.primary[600],
    inactive: Colors.gray[400],
  },
};

// Dark Theme
export const darkTheme = {
  background: Colors.gray[900],
  surface: Colors.gray[800],
  card: Colors.gray[800],
  text: {
    primary: Colors.white,
    secondary: Colors.gray[300],
    disabled: Colors.gray[500],
  },
  border: Colors.gray[700],
  shadow: Colors.black,
  tint: Colors.primary[400],
  tabBar: {
    background: Colors.gray[800],
    active: Colors.primary[400],
    inactive: Colors.gray[500],
  },
};

// Component Specific Colors
export const componentColors = {
  button: {
    primary: {
      background: Colors.primary[600],
      text: Colors.white,
      border: Colors.primary[600],
    },
    secondary: {
      background: Colors.gray[100],
      text: Colors.gray[900],
      border: Colors.gray[300],
    },
    danger: {
      background: Colors.error,
      text: Colors.white,
      border: Colors.error,
    },
    ghost: {
      background: Colors.transparent,
      text: Colors.primary[600],
      border: Colors.transparent,
    },
  },
  sos: {
    background: Colors.error,
    ring: Colors.white,
    text: Colors.white,
    shadow: Colors.error + '40',
  },
};

// Typography Scale
export const typography = {
  // Headlines
  h1: { fontSize: 32, fontWeight: '700' as const, lineHeight: 40 },
  h2: { fontSize: 28, fontWeight: '600' as const, lineHeight: 36 },
  h3: { fontSize: 24, fontWeight: '600' as const, lineHeight: 32 },
  h4: { fontSize: 20, fontWeight: '600' as const, lineHeight: 28 },
  h5: { fontSize: 18, fontWeight: '600' as const, lineHeight: 24 },
  h6: { fontSize: 16, fontWeight: '600' as const, lineHeight: 22 },
  
  // Body Text
  body1: { fontSize: 16, fontWeight: '400' as const, lineHeight: 24 },
  body2: { fontSize: 14, fontWeight: '400' as const, lineHeight: 20 },
  body3: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  
  // Interactive Elements
  button: { fontSize: 16, fontWeight: '500' as const, lineHeight: 20 },
  caption: { fontSize: 12, fontWeight: '400' as const, lineHeight: 16 },
  overline: { fontSize: 10, fontWeight: '500' as const, lineHeight: 16, letterSpacing: 1.5 },
};

// Spacing Scale
export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  '2xl': 40,
  '3xl': 48,
  '4xl': 64,
};

// Border Radius Scale
export const borderRadius = {
  xs: 4,
  sm: 6,
  md: 8,
  lg: 12,
  xl: 16,
  '2xl': 24,
  full: 999,
};

// Shadow Scale
export const shadows = {
  sm: {
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 2,
  },
  md: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  lg: {
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 16,
    elevation: 8,
  },
  xl: {
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 24,
    elevation: 12,
  },
};

// Theme Hook
export function useTheme() {
  const colorScheme = useColorScheme();
  return {
    colors: colorScheme === 'dark' ? darkTheme : lightTheme,
    dark: colorScheme === 'dark',
    spacing,
    typography,
    borderRadius,
    shadows,
    componentColors,
    safetyColors: Colors.safety,
  };
}
