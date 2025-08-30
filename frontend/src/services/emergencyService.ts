import apiClient from './api';

export interface EmergencyContact {
  id: string;
  name: string;
  phone: string;
  relationship: string;
  priority: number;
}

export interface EmergencyAlert {
  id: string;
  type: 'panic' | 'medical' | 'police' | 'fire';
  location: {
    latitude: number;
    longitude: number;
    address?: string;
  };
  timestamp: string;
  status: 'active' | 'resolved' | 'cancelled';
  message?: string;
}

export class EmergencyService {
  // Trigger emergency alert
  async triggerEmergency(emergency: {
    type: 'panic' | 'medical' | 'police' | 'fire';
    location: { latitude: number; longitude: number };
    message?: string;
  }): Promise<{ success: boolean; data?: EmergencyAlert; error?: string }> {
    try {
      const response = await apiClient.triggerEmergency(emergency);
      
      if (response.success) {
        return { success: true, data: response.data };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Error triggering emergency:', error);
      return { success: false, error: error.message };
    }
  }

  // Update emergency status
  async updateEmergencyStatus(
    emergencyId: string, 
    status: string
  ): Promise<{ success: boolean; error?: string }> {
    try {
      const response = await apiClient.updateEmergencyStatus(emergencyId, status);
      
      if (response.success) {
        return { success: true };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Error updating emergency status:', error);
      return { success: false, error: error.message };
    }
  }

  // Add emergency contact
  async addEmergencyContact(contact: {
    name: string;
    phone: string;
    relationship: string;
  }): Promise<{ success: boolean; data?: EmergencyContact; error?: string }> {
    try {
      const response = await apiClient.addGuardian(contact);
      
      if (response.success) {
        return { success: true, data: response.data };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Error adding emergency contact:', error);
      return { success: false, error: error.message };
    }
  }

  // Get guardian locations (for family tracking)
  async getGuardianLocations(): Promise<{ 
    success: boolean; 
    data?: { id: string; name: string; location: { latitude: number; longitude: number } }[]; 
    error?: string;
  }> {
    try {
      const response = await apiClient.getGuardianLocations();
      
      if (response.success) {
        return { success: true, data: response.data };
      }
      
      return { success: false, error: response.error };
    } catch (error: any) {
      console.error('Error getting guardian locations:', error);
      return { success: false, error: error.message };
    }
  }
}

export const emergencyService = new EmergencyService();
