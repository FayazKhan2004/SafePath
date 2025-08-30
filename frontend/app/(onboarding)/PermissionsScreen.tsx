import { Feather } from '@expo/vector-icons';
import * as Location from 'expo-location';
import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Button } from '../../src/ui/components/Button';

export default function PermissionsScreen() {
  const [permissions, setPermissions] = useState({
    location: false,
    notifications: false,
    motion: false, // Assuming motion permission is handled similarly
  });

  const handleNext = () => {
    router.push('/(onboarding)/GuardianSetupScreen');
  };

  const handleBack = () => {
    router.back();
  };

  const requestLocationPermission = async () => {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status === 'granted') {
      setPermissions(prev => ({ ...prev, location: true }));
    }
  };

  const requestNotificationsPermission = async () => {
    try {
      // For Expo Go compatibility, we'll simulate the permission request
      // In a production app with development build, you would use:
      // const { status } = await Notifications.requestPermissionsAsync();
      
      // Simulate permission granted for demo purposes
      setPermissions(prev => ({ ...prev, notifications: true }));
      
      // In a real app, you could also use the native permission API:
      // if ('Notification' in window) {
      //   const permission = await Notification.requestPermission();
      //   setPermissions(prev => ({ ...prev, notifications: permission === 'granted' }));
      // }
    } catch (error) {
      console.log('Notification permission request failed:', error);
    }
  };

  const requestMotionPermission = async () => {
    // This is a placeholder for motion permission handling
    // You might need a specific library for this, e.g., for pedometer data
    setPermissions(prev => ({ ...prev, motion: true }));
  };

  const allPermissionsGranted = Object.values(permissions).every(Boolean);

  const permissionItems = [
    {
      id: 'location' as const,
      icon: 'map-pin',
      title: 'Location Access',
      description: 'Find safe routes and your exact location during emergencies',
      color: '#D1FAE5',
      iconColor: '#10B981',
      action: requestLocationPermission,
    },
    {
      id: 'notifications' as const,
      icon: 'bell',
      title: 'Notifications',
      description: 'Receive safety alerts and emergency notifications',
      color: '#DBEAFE',
      iconColor: '#3B82F6',
      action: requestNotificationsPermission,
    },
    {
      id: 'motion' as const,
      icon: 'smartphone',
      title: 'Motion Sensors',
      description: 'Detect falls and unusual movements for automatic alerts',
      color: '#E9D5FF',
      iconColor: '#8B5CF6',
      action: requestMotionPermission,
    },
  ];

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack}>
          <Feather name="arrow-left" size={20} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Permissions</Text>
        <View style={{ width: 20 }} />
      </View>

      <View style={styles.heading}>
        <Text style={styles.title}>Enable Key Features</Text>
        <Text style={styles.subtitle}>
          SafePath needs these permissions to keep you safe and provide the best experience.
        </Text>
      </View>

      <View style={styles.permissionsList}>
        {permissionItems.map((item) => {
          const isGranted = permissions[item.id];
          return (
            <View key={item.id} style={styles.card}>
              <View style={[styles.iconContainer, { backgroundColor: item.color }]}>
                <Feather name={item.icon as any} size={24} color={item.iconColor} />
              </View>
              <View style={styles.permissionInfo}>
                <Text style={styles.permissionTitle}>{item.title}</Text>
                <Text style={styles.permissionDescription}>{item.description}</Text>
                <Button
                  onPress={item.action}
                  disabled={isGranted}
                  variant={isGranted ? 'secondary' : 'primary'}
                  size="small"
                  style={styles.permissionButton}
                  title={isGranted ? 'Granted' : 'Grant Access'}
                />
              </View>
            </View>
          );
        })}
      </View>

      <Button onPress={handleNext} disabled={!allPermissionsGranted} 
        style={styles.continueButton} title="Continue" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f4f4f5',
    padding: 24,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 32,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
  },
  heading: {
    alignItems: 'center',
    marginBottom: 32,
  },
  title: {
    fontSize: 24,
    fontWeight: '600',
    marginBottom: 8,
  },
  subtitle: {
    color: '#71717a',
    textAlign: 'center',
  },
  permissionsList: {
    flex: 1,
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  iconContainer: {
    padding: 12,
    borderRadius: 9999,
    marginRight: 16,
  },
  permissionInfo: {
    flex: 1,
  },
  permissionTitle: {
    fontWeight: '600',
    marginBottom: 4,
  },
  permissionDescription: {
    color: '#71717a',
    fontSize: 12,
    marginBottom: 12,
  },
  permissionButton: {
    width: '100%',
  },
  continueButton: {
    marginTop: 32,
  },
});
