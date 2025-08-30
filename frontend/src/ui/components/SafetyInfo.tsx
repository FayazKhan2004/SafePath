import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme';
import { SafetyData } from '../../hooks/useSafety';

interface SafetyInfoProps {
  safetyData: SafetyData;
  style?: any;
}

export const SafetyInfo: React.FC<SafetyInfoProps> = ({ safetyData, style }) => {
  const theme = useTheme();

  const getRiskColor = (riskLevel: string) => {
    switch (riskLevel) {
      case 'low':
        return '#10B981'; // Green
      case 'medium':
        return '#F59E0B'; // Amber
      case 'high':
        return '#EF4444'; // Red
      default:
        return theme.colors.tint;
    }
  };

  const getRiskIcon = (riskLevel: string) => {
    switch (riskLevel) {
      case 'low':
        return 'shield-checkmark';
      case 'medium':
        return 'warning';
      case 'high':
        return 'alert-circle';
      default:
        return 'information-circle';
    }
  };

  if (safetyData.isLoading) {
    return (
      <View style={[styles.container, { backgroundColor: theme.colors.card }, style]}>
        <View style={styles.loadingRow}>
          <ActivityIndicator size="small" color={theme.colors.tint} />
          <Text style={[styles.loadingText, { color: theme.colors.text.primary }]}>
            Loading safety info...
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: theme.colors.card }, style]}>
      <View style={styles.compactRow}>
        <View style={styles.scoreSection}>
          <Ionicons
            name={getRiskIcon(safetyData.riskLevel)}
            size={20}
            color={getRiskColor(safetyData.riskLevel)}
          />
          <Text style={[styles.score, { color: getRiskColor(safetyData.riskLevel) }]}>
            {safetyData.safetyScore}
          </Text>
          <Text style={[styles.scoreLabel, { color: theme.colors.text.secondary }]}>
            Safety
          </Text>
        </View>
        
        <View style={styles.infoSection}>
          <View style={[styles.riskBadge, { backgroundColor: getRiskColor(safetyData.riskLevel) + '20' }]}>
            <Text style={[styles.riskText, { color: getRiskColor(safetyData.riskLevel) }]}>
              {safetyData.riskLevel.toUpperCase()}
            </Text>
          </View>
          
          {safetyData.hotspots.length > 0 && (
            <Text style={[styles.hotspotsText, { color: theme.colors.text.secondary }]}>
              {safetyData.hotspots.length} hotspot{safetyData.hotspots.length !== 1 ? 's' : ''} nearby
            </Text>
          )}
        </View>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderRadius: 8,
    marginVertical: 4,
    elevation: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
  },
  loadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingText: {
    marginLeft: 8,
    fontSize: 14,
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  scoreSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  score: {
    fontSize: 24,
    fontWeight: 'bold',
    marginHorizontal: 8,
  },
  scoreLabel: {
    fontSize: 12,
    fontWeight: '500',
  },
  infoSection: {
    alignItems: 'flex-end',
  },
  riskBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 4,
    marginBottom: 4,
  },
  riskText: {
    fontSize: 10,
    fontWeight: '600',
  },
  hotspotsText: {
    fontSize: 11,
    textAlign: 'right',
  },
});

export default SafetyInfo;
