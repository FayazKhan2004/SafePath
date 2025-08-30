import { useColorScheme as useRNColorScheme } from 'react-native';

export function useColorScheme() {
  return useRNColorScheme();
}

export { useTheme } from '../theme';

// Re-export safety hooks
export { useSafetyData, useRouteAnalysis, useEmergency } from '../../hooks/useSafety';
