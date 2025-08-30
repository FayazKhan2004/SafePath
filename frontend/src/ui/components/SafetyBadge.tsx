import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    StyleSheet,
    Text,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../hooks';

interface SafetyBadgeProps {
  level: 'high' | 'medium' | 'low' | 'critical';
  score?: number;
  style?: ViewStyle;
  size?: 'small' | 'medium' | 'large';
}

export const SafetyBadge: React.FC<SafetyBadgeProps> = ({
  level,
  score,
  style,
  size = 'medium',
}) => {
  const theme = useTheme();

  const getSafetyColor = () => {
    return theme.safetyColors[level];
  };

  const getSafetyIcon = () => {
    const icons = {
      high: 'shield-checkmark',
      medium: 'shield-half',
      low: 'warning',
      critical: 'alert-circle',
    } as const;
    return icons[level];
  };

  const getSafetyText = () => {
    const texts = {
      high: 'Safe',
      medium: 'Caution',
      low: 'Unsafe',
      critical: 'Danger',
    };
    return texts[level];
  };

  const getSizeStyles = () => {
    const sizes = {
      small: {
        container: { paddingHorizontal: 8, paddingVertical: 4 },
        text: { fontSize: 12 },
        icon: 16,
      },
      medium: {
        container: { paddingHorizontal: 12, paddingVertical: 6 },
        text: { fontSize: 14 },
        icon: 18,
      },
      large: {
        container: { paddingHorizontal: 16, paddingVertical: 8 },
        text: { fontSize: 16 },
        icon: 20,
      },
    };
    return sizes[size];
  };

  const sizeStyles = getSizeStyles();
  const safetyColor = getSafetyColor();

  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: safetyColor + '20',
      borderRadius: theme.borderRadius.full,
      borderWidth: 1,
      borderColor: safetyColor,
      ...sizeStyles.container,
    },
    text: {
      color: safetyColor,
      fontWeight: '600',
      marginLeft: theme.spacing.xs,
      ...sizeStyles.text,
    },
    scoreText: {
      color: safetyColor,
      fontWeight: '700',
      marginLeft: theme.spacing.xs,
      ...sizeStyles.text,
    },
  });

  return (
    <View style={[styles.container, style]}>
      <Ionicons 
        name={getSafetyIcon()} 
        size={sizeStyles.icon} 
        color={safetyColor} 
      />
      <Text style={styles.text}>
        {getSafetyText()}
      </Text>
      {score !== undefined && (
        <Text style={styles.scoreText}>
          {score}%
        </Text>
      )}
    </View>
  );
};
