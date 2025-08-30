import apiClient from './api';

export interface User {
  id: string;
  name: string;
  email: string;
  phone?: string;
  profilePicture?: string;
}

export interface AuthState {
  isAuthenticated: boolean;
  user: User | null;
  token: string | null;
  isLoading: boolean;
}

// Backend-only auth service
export class AuthService {
  private static instance: AuthService;

  constructor() {}

  static getInstance(useClerk: boolean = false): AuthService {
    if (!AuthService.instance) {
      AuthService.instance = new AuthService();
    }
    return AuthService.instance;
  }

  // Register with backend (bypass Clerk)
  async registerWithBackend(userData: {
    name: string;
    email: string;
    phone: string;
    password: string;
    emergencyContacts?: {
      name: string;
      phone: string;
      relationship: string;
    }[];
  }) {
    try {
      const response = await apiClient.register(userData);
      
      if (response.success && response.data?.token) {
        await apiClient.saveAuthToken(response.data.token);
        return { success: true, user: response.data.user };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Registration error:', error);
      return { success: false, error: error.message };
    }
  }

  // Login with backend (bypass Clerk)
  async loginWithBackend(credentials: {
    email: string;
    password: string;
  }) {
    try {
      const response = await apiClient.login(credentials);
      
      if (response.success && response.data?.token) {
        await apiClient.saveAuthToken(response.data.token);
        return { success: true, user: response.data.user };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Login error:', error);
      return { success: false, error: error.message };
    }
  }

  // Logout
  async logout() {
    try {
      await apiClient.logout();
      return { success: true };
    } catch (error: any) {
      console.error('Logout error:', error);
      return { success: false, error: error.message };
    }
  }

  // Get user profile from backend
  async getUserProfile() {
    try {
      const response = await apiClient.getProfile();
      
      if (response.success) {
        return { success: true, user: response.data };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Profile error:', error);
      return { success: false, error: error.message };
    }
  }
}

// Hook for backend-only authentication
import { useState, useEffect } from 'react';
export const useAuthService = () => {
  const authService = AuthService.getInstance();
  const [isLoaded, setIsLoaded] = useState(false);
  const [isSignedIn, setIsSignedIn] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);

  useEffect(() => {
    // Check if user is signed in by fetching profile
    (async () => {
      try {
        const profile = await authService.getUserProfile();
        if (profile.success && profile.user) {
          setIsSignedIn(true);
          setUserId(profile.user.id);
        } else {
          setIsSignedIn(false);
          setUserId(null);
        }
      } catch {
        setIsSignedIn(false);
        setUserId(null);
      } finally {
        setIsLoaded(true);
      }
    })();
  }, []);

  return {
    isLoaded,
    isSignedIn,
    userId,
    signOut: authService.logout.bind(authService),
    registerWithBackend: authService.registerWithBackend.bind(authService),
    loginWithBackend: authService.loginWithBackend.bind(authService),
    getUserProfile: authService.getUserProfile.bind(authService),
  };
};

export default AuthService;
