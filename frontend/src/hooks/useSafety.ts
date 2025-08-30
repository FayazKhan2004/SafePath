import { useEffect, useState } from 'react';
import { safetyService, CrimeHotspot } from '../services/safetyService';
import { emergencyService } from '../services/emergencyService';

export interface SafetyData {
  hotspots: CrimeHotspot[];
  safetyScore: number;
  riskLevel: 'low' | 'medium' | 'high';
  recommendations: string[];
  isLoading: boolean;
}

export const useSafetyData = (location: { latitude: number; longitude: number } | null) => {
  const [safetyData, setSafetyData] = useState<SafetyData>({
    hotspots: [],
    safetyScore: 8.5,
    riskLevel: 'low',
    recommendations: [],
    isLoading: true,
  });

  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const loadSafetyData = async () => {
      if (!location) return;

      console.log('Loading safety data for location:', location);
      setSafetyData(prev => ({ ...prev, isLoading: true }));
      setError(null);

      try {
        // Get crime hotspots
        console.log('Fetching crime hotspots...');
        const hotspotsResult = await safetyService.getCrimeHotspots({
          latitude: location.latitude,
          longitude: location.longitude,
          radius: 5000, // 5km radius
        });

        console.log('Hotspots result:', hotspotsResult);

        if (hotspotsResult.success && hotspotsResult.data) {
          // Calculate overall safety score based on hotspots
          const hotspots = hotspotsResult.data;
          console.log('Processing hotspots:', hotspots);
          
          const totalRiskScore = hotspots.reduce((sum, hotspot) => {
            const riskValue = hotspot.riskLevel === 'high' ? 3 : hotspot.riskLevel === 'medium' ? 2 : 1;
            return sum + riskValue;
          }, 0);

          const safetyScore = Math.max(1, 10 - (totalRiskScore / Math.max(hotspots.length, 1)));
          const riskLevel: 'low' | 'medium' | 'high' = 
            safetyScore >= 7 ? 'low' : safetyScore >= 4 ? 'medium' : 'high';

          // Get safety predictions for additional recommendations
          console.log('Fetching safety predictions...');
          const predictionsResult = await safetyService.getSafetyPredictions({
            latitude: location.latitude,
            longitude: location.longitude,
            timeOfDay: new Date().getHours().toString(),
          });

          console.log('Predictions result:', predictionsResult);

          const recommendations = predictionsResult.success && predictionsResult.data?.recommendations 
            ? predictionsResult.data.recommendations 
            : [
                'Stay in well-lit areas',
                'Travel in groups when possible',
                'Keep emergency contacts updated',
              ];

          const finalData = {
            hotspots,
            safetyScore: Math.round(safetyScore * 10) / 10,
            riskLevel,
            recommendations,
            isLoading: false,
          };

          console.log('Final safety data:', finalData);
          setSafetyData(finalData);
        } else {
          console.log('API failed, using fallback data');
          // Fallback to mock data if API fails
          setSafetyData({
            hotspots: [],
            safetyScore: 8.5,
            riskLevel: 'low',
            recommendations: [
              'Stay in well-lit areas',
              'Travel in groups when possible',
              'Keep emergency contacts updated',
            ],
            isLoading: false,
          });
        }
      } catch (err: any) {
        console.error('Error loading safety data:', err);
        setError(err.message);
        // Set fallback data on error
        setSafetyData({
          hotspots: [],
          safetyScore: 8.5,
          riskLevel: 'low',
          recommendations: [
            'Stay in well-lit areas',
            'Travel in groups when possible',
            'Keep emergency contacts updated',
          ],
          isLoading: false,
        });
      }
    };

    if (location) {
      loadSafetyData();
    }
  }, [location]);

  const refreshSafetyData = async () => {
    if (!location) return;
    
    setSafetyData(prev => ({ ...prev, isLoading: true }));
    setError(null);

    try {
      const hotspotsResult = await safetyService.getCrimeHotspots({
        latitude: location.latitude,
        longitude: location.longitude,
        radius: 5000,
      });

      if (hotspotsResult.success && hotspotsResult.data) {
        const hotspots = hotspotsResult.data;
        const totalRiskScore = hotspots.reduce((sum, hotspot) => {
          const riskValue = hotspot.riskLevel === 'high' ? 3 : hotspot.riskLevel === 'medium' ? 2 : 1;
          return sum + riskValue;
        }, 0);

        const safetyScore = Math.max(1, 10 - (totalRiskScore / hotspots.length));
        const riskLevel: 'low' | 'medium' | 'high' = 
          safetyScore >= 7 ? 'low' : safetyScore >= 4 ? 'medium' : 'high';

        setSafetyData({
          hotspots,
          safetyScore: Math.round(safetyScore * 10) / 10,
          riskLevel,
          recommendations: [
            'Stay in well-lit areas',
            'Travel in groups when possible',
            'Keep emergency contacts updated',
          ],
          isLoading: false,
        });
      }
    } catch (err: any) {
      console.error('Error refreshing safety data:', err);
      setError(err.message);
      setSafetyData(prev => ({ ...prev, isLoading: false }));
    }
  };

  return {
    safetyData,
    error,
    refreshSafetyData,
  };
};

export const useRouteAnalysis = () => {
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const analyzeRoute = async (routeData: {
    origin: { latitude: number; longitude: number };
    destination: { latitude: number; longitude: number };
    travelMode?: 'walking' | 'driving' | 'transit';
  }) => {
    setIsAnalyzing(true);
    
    try {
      const result = await safetyService.analyzeRouteSafety(routeData);
      
      if (result.success) {
        return result.data;
      } else {
        console.warn('Route analysis failed:', result.error);
        return null;
      }
    } catch (error: any) {
      console.error('Route analysis error:', error);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  const getSafeRoute = async (routeData: {
    origin: { latitude: number; longitude: number };
    destination: { latitude: number; longitude: number };
    travelMode?: 'walking' | 'driving' | 'transit';
  }) => {
    setIsAnalyzing(true);
    
    try {
      const result = await safetyService.getSafeRoute(routeData);
      
      if (result.success) {
        return result.data;
      } else {
        console.warn('Safe route request failed:', result.error);
        return null;
      }
    } catch (error: any) {
      console.error('Safe route error:', error);
      return null;
    } finally {
      setIsAnalyzing(false);
    }
  };

  return {
    analyzeRoute,
    getSafeRoute,
    isAnalyzing,
  };
};

export const useEmergency = () => {
  const [isTriggering, setIsTriggering] = useState(false);

  const triggerEmergency = async (emergency: {
    type: 'panic' | 'medical' | 'police' | 'fire';
    location: { latitude: number; longitude: number };
    message?: string;
  }) => {
    setIsTriggering(true);
    
    try {
      const result = await emergencyService.triggerEmergency(emergency);
      
      if (result.success) {
        return result.data;
      } else {
        console.error('Emergency trigger failed:', result.error);
        return null;
      }
    } catch (error: any) {
      console.error('Emergency trigger error:', error);
      return null;
    } finally {
      setIsTriggering(false);
    }
  };

  return {
    triggerEmergency,
    isTriggering,
  };
};
