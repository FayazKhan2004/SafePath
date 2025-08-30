import { API_ENDPOINTS, buildApiUrl } from '../config/api';
import * as SecureStore from 'expo-secure-store';

// Get auth token from storage
const getAuthToken = async () => {
  try {
    return await SecureStore.getItemAsync('auth_token');
  } catch (error) {
    console.error('Error getting auth token:', error);
    return null;
  }
};

export async function fetchSafeRoutes(origin: any, destination: string) {
  try {
    const token = await getAuthToken();
    const response = await fetch(buildApiUrl(API_ENDPOINTS.ROUTES.SAFE), {
      method: "POST",
      headers: { 
        "Content-Type": "application/json",
        ...(token && { "Authorization": `Bearer ${token}` })
      },
      body: JSON.stringify({ origin, destination }),
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: Failed to fetch routes`);
    }
    
    const data = await response.json();
    return data;
  } catch (error) {
    console.error("fetchSafeRoutes error:", error);
    return { success: false, routes: [] };
  }
}
