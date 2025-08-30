import apiClient from '../services/api';

// Simple API connection test
export const testBackendConnection = async () => {
  try {
    console.log('Testing backend connection...');
    
    // Try to make a simple GET request to health endpoint
    const response = await fetch('http://localhost:3000/health');
    const data = await response.json();
    
    console.log('Health check response:', data);
    return { success: true, data };
  } catch (error: any) {
    console.error('Backend connection test failed:', error);
    return { success: false, error: error.message };
  }
};

// Test crime hotspots API specifically
export const testCrimeAPI = async () => {
  try {
    console.log('Testing crime API...');
    
    const testLocation = {
      latitude: 12.9716,
      longitude: 77.5946,
      radius: 5000
    };
    
    const result = await apiClient.getCrimeHotspots(testLocation);
    console.log('Crime API test result:', result);
    
    return result;
  } catch (error: any) {
    console.error('Crime API test failed:', error);
    return { success: false, error: error.message };
  }
};
