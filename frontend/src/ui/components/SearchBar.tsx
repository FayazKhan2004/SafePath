import { Ionicons } from '@expo/vector-icons';
import React, { useState } from 'react';
import {
    StyleSheet,
    TextInput,
    TouchableOpacity,
    View,
    ViewStyle,
} from 'react-native';
import { useTheme } from '../hooks';

interface SearchBarProps {
  placeholder?: string;
  onSearch?: (query: string) => void;
  onClear?: () => void;
  style?: ViewStyle;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  placeholder = "Search location...",
  onSearch,
  onClear,
  style,
}) => {
  const [query, setQuery] = useState('');
  const theme = useTheme();

  const handleSearch = () => {
    if (onSearch) {
      onSearch(query);
    }
  };

  const handleClear = () => {
    setQuery('');
    if (onClear) {
      onClear();
    }
  };

  const styles = StyleSheet.create({
    container: {
      flexDirection: 'row',
      alignItems: 'center',
      backgroundColor: theme.colors.card,
      borderRadius: theme.borderRadius.lg,
      paddingHorizontal: theme.spacing.md,
      paddingVertical: theme.spacing.sm,
      borderWidth: 1,
      borderColor: theme.colors.border,
      ...theme.shadows.sm,
    },
    input: {
      flex: 1,
      ...theme.typography.body1,
      color: theme.colors.text.primary,
      marginLeft: theme.spacing.sm,
      marginRight: theme.spacing.sm,
    },
    iconButton: {
      padding: theme.spacing.xs,
    },
  });

  return (
    <View style={[styles.container, style]}>
      <TouchableOpacity onPress={handleSearch} style={styles.iconButton}>
        <Ionicons 
          name="search" 
          size={20} 
          color={theme.colors.text.secondary} 
        />
      </TouchableOpacity>
      
      <TextInput
        style={styles.input}
        placeholder={placeholder}
        placeholderTextColor={theme.colors.text.secondary}
        value={query}
        onChangeText={setQuery}
        onSubmitEditing={handleSearch}
        returnKeyType="search"
      />
      
      {query.length > 0 && (
        <TouchableOpacity onPress={handleClear} style={styles.iconButton}>
          <Ionicons 
            name="close-circle" 
            size={20} 
            color={theme.colors.text.secondary} 
          />
        </TouchableOpacity>
      )}
    </View>
  );
};
