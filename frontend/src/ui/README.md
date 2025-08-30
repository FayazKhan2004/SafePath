# SafePath UI Structure

This document outlines the new unified UI structure for the SafePath application.

## 📁 Directory Structure

```
src/ui/
├── theme/
│   └── index.ts          # Comprehensive theme system with colors, typography, spacing
├── hooks/
│   └── index.ts          # UI-related hooks (useTheme, useColorScheme)
├── components/
│   ├── Button.tsx        # Enhanced button component with variants
│   ├── SearchBar.tsx     # Location search component
│   ├── SafetyBadge.tsx   # Safety level indicator
│   ├── QuickActionCard.tsx # Action cards for dashboard
│   └── index.ts          # Component exports
├── styles/
│   └── mapStyles.ts      # Enhanced map styling for light/dark modes
└── index.ts              # Main UI exports
```

## 🎨 Theme System

### Colors
- **Primary**: Blue-based palette (50-900 shades)
- **Safety**: Green (high), Yellow (medium), Red (low/critical)
- **Semantic**: Success, Warning, Error, Info
- **Grayscale**: Comprehensive gray palette
- **Theme-aware**: Automatic light/dark mode switching

### Typography
- **Headlines**: h1-h6 with proper hierarchy
- **Body Text**: body1-body3 variants
- **Interactive**: Button, caption, overline styles
- **Consistent**: Line heights and font weights

### Spacing
- **Scale**: xs(4) to 4xl(64) pixel values
- **Consistent**: Used throughout all components
- **Responsive**: Works across different screen sizes

## 🧩 Components

### Button
- **Variants**: Primary, Secondary, Danger, Ghost
- **Sizes**: Small, Medium, Large
- **States**: Normal, Disabled, Loading
- **Icons**: Support for icon integration

### SearchBar
- **Features**: Search icon, clear button, placeholder text
- **Theming**: Automatically adapts to light/dark mode
- **Callbacks**: onSearch, onClear handlers

### SafetyBadge
- **Levels**: High, Medium, Low, Critical
- **Display**: Icon + text + optional score
- **Sizes**: Small, Medium, Large
- **Colors**: Contextual safety colors

### QuickActionCard
- **Layout**: Icon + title + subtitle
- **Variants**: Primary, Secondary, Danger
- **Interactive**: Touch feedback and callbacks

## 🗺️ Enhanced Dashboard

### Features
1. **Real-time Location**: GPS-based user positioning
2. **Safety Indicators**: Dynamic safety scoring and visualization
3. **Interactive Map**: Custom markers and safety zones
4. **Quick Actions**: Collapsible action panel
5. **Emergency SOS**: Prominent emergency button
6. **Search Functionality**: Location-based search

### Safety Features
- **Safe Havens**: Hospitals, police stations, fire departments
- **Safety Zones**: Color-coded area safety indicators
- **Real-time Scoring**: Dynamic safety assessment
- **Emergency Access**: Quick SOS functionality

### UI Improvements
- **Responsive Design**: Works on all screen sizes
- **Accessibility**: Proper contrast and touch targets
- **Performance**: Optimized rendering and state management
- **Theme Support**: Seamless light/dark mode switching

## 🔧 Usage

### Importing Components
```tsx
import {
  useTheme,
  Button,
  SearchBar,
  SafetyBadge,
  QuickActionCard,
} from '../../../src/ui';
```

### Using the Theme
```tsx
const theme = useTheme();

const styles = StyleSheet.create({
  container: {
    backgroundColor: theme.colors.background,
    padding: theme.spacing.md,
  },
  text: {
    ...theme.typography.body1,
    color: theme.colors.text.primary,
  },
});
```

### Creating Themed Components
```tsx
const MyComponent = () => {
  const theme = useTheme();
  
  return (
    <View style={{ 
      backgroundColor: theme.colors.card,
      borderRadius: theme.borderRadius.lg,
      ...theme.shadows.md 
    }}>
      {/* Component content */}
    </View>
  );
};
```

## 🚀 Migration Guide

### Old Structure → New Structure
- `constants/Colors.ts` → `src/ui/theme/index.ts`
- `styles/themes.tsx` → `src/ui/theme/index.ts`
- `styles/mapStyles.tsx` → `src/ui/styles/mapStyles.ts`
- `hooks/` → `src/ui/hooks/`
- `components/ui/` → `src/ui/components/`

### Import Updates
```tsx
// Old
import { colors } from '../../../styles/themes';
import SearchBar from '../../../components/ui/searchBar';

// New
import { useTheme, SearchBar } from '../../../src/ui';
```

## 📱 Future Enhancements

1. **Animation System**: Add smooth transitions and micro-interactions
2. **Component Library**: Expand with more reusable components
3. **Design Tokens**: Implement design token system
4. **Storybook**: Add component documentation and testing
5. **Accessibility**: Enhance screen reader and keyboard navigation support

## 🎯 Best Practices

1. **Use the theme system** for all styling decisions
2. **Follow the spacing scale** for consistent layouts
3. **Use semantic colors** for better accessibility
4. **Test in both light and dark modes**
5. **Keep components focused and reusable**
6. **Document component props and usage**

This new structure provides a solid foundation for scalable UI development and consistent design implementation across the SafePath application.
