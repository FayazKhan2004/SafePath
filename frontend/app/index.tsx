import { Redirect } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { AuthService } from '../src/services/authService';

export default function Index() {
  const [isLoading, setIsLoading] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const authService = AuthService.getInstance();

  useEffect(() => {
    checkAuthStatus();
  }, []);

  const checkAuthStatus = async () => {
    try {
      // Check if there's a stored auth token
      const token = await SecureStore.getItemAsync('auth_token');
      
      if (token) {
        // Optionally verify the token with the backend
        const profileResult = await authService.getUserProfile();
        if (profileResult.success) {
          setIsAuthenticated(true);
        } else {
          // Token might be expired, clear it
          await SecureStore.deleteItemAsync('auth_token');
          setIsAuthenticated(false);
        }
      } else {
        setIsAuthenticated(false);
      }
    } catch (error) {
      console.error('Error checking auth status:', error);
      setIsAuthenticated(false);
    } finally {
      setIsLoading(false);
    }
  };

  // Show loading while checking auth state
  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#007AFF" />
        <Text style={{ marginTop: 16, fontSize: 16, color: '#666' }}>
          Loading authentication...
        </Text>
      </View>
    )
  }

  // Redirect based on authentication state
  if (isAuthenticated) {
    console.log('User is authenticated, redirecting to dashboard');
    return <Redirect href="/(app)/(tabs)/Dashboard" />;
  }

  console.log('User is not authenticated, redirecting to login');
  return <Redirect href="/(auth)/login" />;
}
