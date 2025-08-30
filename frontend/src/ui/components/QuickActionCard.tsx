import { Ionicons } from '@expo/vector-icons';
import React from 'react';
import {
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../hooks';

interface QuickActionCardProps {
  title: string;
  subtitle?: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: ViewStyle;
}

export const QuickActionCard: React.FC<QuickActionCardProps> = ({
  title,
  subtitle,
  icon,
  onPress,
  variant = 'primary',
  style,
}) => {
  const theme = useTheme();

  const getVariantStyles = () => {
    const variants = {
      primary: {
        backgroundColor: theme.colors.card,
        borderColor: theme.colors.border,
        iconColor: theme.colors.tint,
        textColor: theme.colors.text.primary,
        subtitleColor: theme.colors.text.secondary,
      },
      secondary: {
        backgroundColor: theme.colors.surface,
        borderColor: theme.colors.border,
        iconColor: theme.colors.text.secondary,
        textColor: theme.colors.text.primary,
        subtitleColor: theme.colors.text.secondary,
      },
      danger: {
        backgroundColor: theme.safetyColors.critical + '10',
        borderColor: theme.safetyColors.critical + '30',
        iconColor: theme.safetyColors.critical,
        textColor: theme.safetyColors.critical,
        subtitleColor: theme.safetyColors.critical + '80',
      },
    };
    return variants[variant];
  };

  const variantStyles = getVariantStyles();

  const styles = StyleSheet.create({
    container: {
      backgroundColor: variantStyles.backgroundColor,
      borderRadius: theme.borderRadius.lg,
      borderWidth: 1,
      borderColor: variantStyles.borderColor,
      padding: theme.spacing.md,
      ...theme.shadows.sm,
    },
    content: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    iconContainer: {
      width: 40,
      height: 40,
      borderRadius: theme.borderRadius.md,
      backgroundColor: variantStyles.iconColor + '15',
      alignItems: 'center',
      justifyContent: 'center',
      marginRight: theme.spacing.md,
    },
    textContainer: {
      flex: 1,
    },
    title: {
      ...theme.typography.body1,
      fontWeight: '600',
      color: variantStyles.textColor,
    },
    subtitle: {
      ...theme.typography.body3,
      color: variantStyles.subtitleColor,
      marginTop: 2,
    },
  });

  return (
    <TouchableOpacity 
      style={[styles.container, style]}
      onPress={onPress}
      activeOpacity={0.7}
    >
      <View style={styles.content}>
        <View style={styles.iconContainer}>
          <Ionicons 
            name={icon} 
            size={20} 
            color={variantStyles.iconColor} 
          />
        </View>
        <View style={styles.textContainer}>
          <Text style={styles.title}>{title}</Text>
          {subtitle && (
            <Text style={styles.subtitle}>{subtitle}</Text>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
};
