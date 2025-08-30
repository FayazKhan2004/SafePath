const axios = require('axios');
const logger = require('../utils/logger');

class GoogleMapsService {
  constructor() {
    this.apiKey = process.env.GOOGLE_MAPS_API_KEY;
    this.baseUrl = 'https://maps.googleapis.com/maps/api';
  }

  // Get route suggestions with safety analysis
  async getRouteAnalysis(origin, destination, preferences = {}) {
    try {
      const { 
        routeType = 'safest', // 'safest' or 'fastest'
        avoidTolls = false,
        avoidHighways = false 
      } = preferences;

      // Get multiple route alternatives
      const routes = await this.getMultipleRoutes(origin, destination, {
        alternatives: true,
        avoidTolls,
        avoidHighways
      });

      // Analyze each route for safety
      const analyzedRoutes = await Promise.all(
        routes.map(route => this.analyzeRouteSafety(route))
      );

      // Sort based on preference
      const sortedRoutes = this.sortRoutesByPreference(analyzedRoutes, routeType);

      return {
        success: true,
        routes: sortedRoutes,
        recommendation: sortedRoutes[0],
        metadata: {
          analysis_time: new Date().toISOString(),
          route_count: sortedRoutes.length,
          preference: routeType
        }
      };

    } catch (error) {
      logger.error('Google Maps route analysis failed:', error);
      throw new Error('Route analysis failed');
    }
  }

  // Get multiple route alternatives
  async getMultipleRoutes(origin, destination, options = {}) {
    try {
      const params = {
        origin: `${origin.latitude},${origin.longitude}`,
        destination: `${destination.latitude},${destination.longitude}`,
        key: this.apiKey,
        alternatives: options.alternatives || true,
        avoid: this.buildAvoidString(options),
        mode: 'driving',
        departure_time: 'now',
        traffic_model: 'best_guess'
      };

      const response = await axios.get(`${this.baseUrl}/directions/json`, { params });

      if (response.data.status !== 'OK') {
        throw new Error(`Google Maps API error: ${response.data.status}`);
      }

      return response.data.routes;

    } catch (error) {
      logger.error('Failed to get routes from Google Maps:', error);
      throw error;
    }
  }

  // Analyze route safety using crime data and other factors
  async analyzeRouteSafety(route) {
    try {
      const CrimeData = require('../models/CrimeData');
      
      // Extract waypoints along the route
      const waypoints = this.extractRouteWaypoints(route);
      
      // Analyze crime data along the route
      const crimeAnalysis = await this.analyzeCrimeAlongRoute(waypoints);
      
      // Calculate lighting score
      const lightingScore = await this.calculateLightingScore(waypoints);
      
      // Get real-time factors
      const realtimeFactors = await this.getRealtimeFactors(waypoints);
      
      // Calculate overall safety score
      const safetyScore = this.calculateSafetyScore({
        crimeAnalysis,
        lightingScore,
        realtimeFactors,
        routeData: route
      });

      return {
        ...route,
        safety_analysis: {
          overall_score: safetyScore.overall,
          crime_risk: safetyScore.crimeRisk,
          lighting_quality: lightingScore,
          real_time_factors: realtimeFactors,
          high_risk_segments: safetyScore.riskSegments,
          recommendations: safetyScore.recommendations
        },
        route_metadata: {
          distance: route.legs[0]?.distance?.text || 'Unknown',
          duration: route.legs[0]?.duration?.text || 'Unknown',
          duration_in_traffic: route.legs[0]?.duration_in_traffic?.text || 'Unknown'
        }
      };

    } catch (error) {
      logger.error('Route safety analysis failed:', error);
      // Return route with basic safety info if analysis fails
      return {
        ...route,
        safety_analysis: {
          overall_score: 50, // Neutral score
          status: 'analysis_failed',
          error: error.message
        }
      };
    }
  }

  // Extract waypoints along route for analysis
  extractRouteWaypoints(route, intervalMeters = 500) {
    const waypoints = [];
    
    try {
      // Decode polyline to get detailed path
      const path = this.decodePolyline(route.overview_polyline.points);
      
      // Sample points at regular intervals
      for (let i = 0; i < path.length; i += Math.floor(path.length / 20)) {
        waypoints.push({
          latitude: path[i].lat,
          longitude: path[i].lng,
          segment_index: i
        });
      }
      
      return waypoints;
    } catch (error) {
      logger.error('Failed to extract waypoints:', error);
      return [];
    }
  }

  // Analyze crime data along route waypoints
  async analyzeCrimeAlongRoute(waypoints) {
    try {
      const CrimeData = require('../models/CrimeData');
      
      const crimeAnalysis = {
        total_incidents: 0,
        high_risk_areas: 0,
        crime_types: {},
        risk_segments: []
      };

      for (const waypoint of waypoints) {
        // Find crimes within 200m of waypoint
        const nearbyCrimes = await CrimeData.find({
          location: {
            $geoWithin: {
              $centerSphere: [
                [waypoint.longitude, waypoint.latitude],
                200 / 6378100 // 200 meters in radians
              ]
            }
          }
        }).limit(50);

        if (nearbyCrimes.length > 0) {
          crimeAnalysis.total_incidents += nearbyCrimes.length;
          
          // Analyze crime types
          nearbyCrimes.forEach(crime => {
            crimeAnalysis.crime_types[crime.crimeType] = 
              (crimeAnalysis.crime_types[crime.crimeType] || 0) + 1;
          });

          // Check if this is a high-risk segment
          const avgRiskScore = nearbyCrimes.reduce((sum, crime) => 
            sum + (crime.riskScore || 0), 0) / nearbyCrimes.length;
          
          if (avgRiskScore > 70) {
            crimeAnalysis.high_risk_areas++;
            crimeAnalysis.risk_segments.push({
              location: waypoint,
              risk_score: avgRiskScore,
              incident_count: nearbyCrimes.length,
              primary_crime_type: this.getPrimaryCrimeType(nearbyCrimes)
            });
          }
        }
      }

      return crimeAnalysis;
    } catch (error) {
      logger.error('Crime analysis along route failed:', error);
      return {
        total_incidents: 0,
        high_risk_areas: 0,
        crime_types: {},
        risk_segments: [],
        error: 'Analysis failed'
      };
    }
  }

  // Calculate lighting score along route
  async calculateLightingScore(waypoints) {
    try {
      let totalLighting = 0;
      let sampleCount = 0;

      for (const waypoint of waypoints) {
        // This would typically integrate with street lighting APIs
        // For now, we'll use a heuristic based on area type
        const lightingScore = await this.estimateLightingScore(waypoint);
        totalLighting += lightingScore;
        sampleCount++;
      }

      return sampleCount > 0 ? Math.round(totalLighting / sampleCount) : 50;
    } catch (error) {
      logger.error('Lighting score calculation failed:', error);
      return 50; // Default neutral score
    }
  }

  // Get real-time factors (crowd density, recent incidents)
  async getRealtimeFactors(waypoints) {
    try {
      const Emergency = require('../models/Emergency');
      const IncidentReport = require('../models/IncidentReport');
      
      // Check for recent emergencies (last 24 hours)
      const recentEmergencies = await Emergency.find({
        location: {
          $geoWithin: {
            $centerSphere: [
              [waypoints[0].longitude, waypoints[0].latitude],
              1000 / 6378100 // 1km radius
            ]
          }
        },
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
        status: { $in: ['active', 'responding'] }
      });

      // Check for recent incident reports
      const recentReports = await IncidentReport.find({
        location: {
          $geoWithin: {
            $centerSphere: [
              [waypoints[0].longitude, waypoints[0].latitude],
              500 / 6378100 // 500m radius
            ]
          }
        },
        createdAt: { $gte: new Date(Date.now() - 12 * 60 * 60 * 1000) },
        status: 'verified'
      });

      return {
        active_emergencies: recentEmergencies.length,
        recent_incidents: recentReports.length,
        crowd_density: await this.estimateCrowdDensity(waypoints),
        time_of_day_risk: this.calculateTimeRisk(),
        weather_conditions: await this.getWeatherRisk(waypoints[0])
      };

    } catch (error) {
      logger.error('Real-time factors analysis failed:', error);
      return {
        active_emergencies: 0,
        recent_incidents: 0,
        crowd_density: 'unknown',
        time_of_day_risk: 'medium'
      };
    }
  }

  // Calculate overall safety score
  calculateSafetyScore({ crimeAnalysis, lightingScore, realtimeFactors, routeData }) {
    let baseScore = 100;
    const recommendations = [];

    // Crime risk impact (0-40 points deduction)
    const crimeImpact = Math.min(crimeAnalysis.total_incidents * 2, 40);
    baseScore -= crimeImpact;

    // High risk areas impact (0-30 points deduction)
    const riskAreaImpact = Math.min(crimeAnalysis.high_risk_areas * 10, 30);
    baseScore -= riskAreaImpact;

    // Lighting impact (0-20 points adjustment)
    const lightingImpact = (lightingScore - 50) * 0.4;
    baseScore += lightingImpact;

    // Real-time factors impact
    baseScore -= realtimeFactors.active_emergencies * 5;
    baseScore -= realtimeFactors.recent_incidents * 3;

    // Time of day risk
    if (realtimeFactors.time_of_day_risk === 'high') {
      baseScore -= 15;
      recommendations.push('Consider traveling during daylight hours');
    }

    // Generate recommendations
    if (crimeAnalysis.high_risk_areas > 0) {
      recommendations.push(`Avoid ${crimeAnalysis.high_risk_areas} high-risk segment(s)`);
    }
    if (lightingScore < 30) {
      recommendations.push('Route has poor lighting - consider alternative');
    }
    if (realtimeFactors.active_emergencies > 0) {
      recommendations.push('Active emergencies nearby - exercise caution');
    }

    const finalScore = Math.max(0, Math.min(100, Math.round(baseScore)));

    return {
      overall: finalScore,
      crimeRisk: this.categorizeSafetyScore(finalScore),
      riskSegments: crimeAnalysis.risk_segments,
      recommendations,
      factors: {
        crime_impact: crimeImpact,
        lighting_impact: lightingImpact,
        realtime_impact: realtimeFactors.active_emergencies * 5 + realtimeFactors.recent_incidents * 3
      }
    };
  }

  // Helper methods
  buildAvoidString(options) {
    const avoid = [];
    if (options.avoidTolls) avoid.push('tolls');
    if (options.avoidHighways) avoid.push('highways');
    return avoid.join('|');
  }

  sortRoutesByPreference(routes, preference) {
    if (preference === 'safest') {
      return routes.sort((a, b) => 
        (b.safety_analysis?.overall_score || 0) - (a.safety_analysis?.overall_score || 0)
      );
    } else {
      // Sort by duration for fastest
      return routes.sort((a, b) => 
        (a.legs[0]?.duration?.value || Infinity) - (b.legs[0]?.duration?.value || Infinity)
      );
    }
  }

  categorizeSafetyScore(score) {
    if (score >= 80) return 'very_safe';
    if (score >= 60) return 'safe';
    if (score >= 40) return 'moderate';
    if (score >= 20) return 'risky';
    return 'high_risk';
  }

  // Utility methods (simplified implementations)
  async estimateLightingScore(waypoint) {
    // Simplified: urban areas generally have better lighting
    // In production, this would use actual lighting data
    return 60; // Default moderate lighting
  }

  async estimateCrowdDensity(waypoints) {
    // Simplified: would integrate with real crowd density APIs
    const hour = new Date().getHours();
    if (hour >= 9 && hour <= 17) return 'high';
    if (hour >= 18 && hour <= 22) return 'medium';
    return 'low';
  }

  calculateTimeRisk() {
    const hour = new Date().getHours();
    if (hour >= 22 || hour <= 5) return 'high';
    if (hour >= 18 || hour <= 8) return 'medium';
    return 'low';
  }

  async getWeatherRisk(waypoint) {
    // Simplified: would integrate with weather APIs
    return 'clear';
  }

  getPrimaryCrimeType(crimes) {
    const counts = {};
    crimes.forEach(crime => {
      counts[crime.crimeType] = (counts[crime.crimeType] || 0) + 1;
    });
    return Object.keys(counts).reduce((a, b) => counts[a] > counts[b] ? a : b);
  }

  // Decode Google Maps polyline
  decodePolyline(encoded) {
    const points = [];
    let index = 0, lat = 0, lng = 0;

    while (index < encoded.length) {
      let b, shift = 0, result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlat = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lat += dlat;

      shift = 0;
      result = 0;
      do {
        b = encoded.charCodeAt(index++) - 63;
        result |= (b & 0x1f) << shift;
        shift += 5;
      } while (b >= 0x20);
      const dlng = ((result & 1) ? ~(result >> 1) : (result >> 1));
      lng += dlng;

      points.push({ lat: lat / 1e5, lng: lng / 1e5 });
    }
    return points;
  }

  // Get safe, balanced, and fast routes for frontend
  async getSafeRoutes(origin, destination) {
    try {
      const originStr = `${origin.latitude},${origin.longitude}`;
      
      const response = await axios.get(`${this.baseUrl}/directions/json`, {
        params: {
          origin: originStr,
          destination: destination,
          alternatives: true,
          key: this.apiKey,
          mode: 'driving',
          departure_time: 'now',
          traffic_model: 'best_guess'
        }
      });

      if (response.data.status !== 'OK' || !response.data.routes) {
        return [];
      }

      // Map Google routes into frontend format with safety scoring
      const routes = await Promise.all(
        response.data.routes.map(async (route, index) => {
          const path = route.overview_polyline ? 
            this.decodePolyline(route.overview_polyline.points).map(point => ({
              latitude: point.lat,
              longitude: point.lng
            })) : 
            route.legs[0].steps.map(step => ({
              latitude: step.start_location.lat,
              longitude: step.start_location.lng
            }));

          const safetyScore = await this.calculateSafetyScore(path);
          const durationValue = route.legs[0].duration.value; // in seconds

          return {
            id: index + 1,
            name: this.getRouteName(index, safetyScore, durationValue),
            duration: route.legs[0].duration.text,
            distance: route.legs[0].distance.text,
            safetyScore: safetyScore,
            color: this.getRouteColor(index, safetyScore),
            path: path,
            durationValue: durationValue
          };
        })
      );

      // Sort and categorize routes
      const sortedBySafety = [...routes].sort((a, b) => b.safetyScore - a.safetyScore);
      const sortedByTime = [...routes].sort((a, b) => a.durationValue - b.durationValue);
      
      // Assign final names and colors
      const finalRoutes = routes.map((route, index) => {
        let name, color;
        
        if (route.id === sortedBySafety[0].id) {
          name = 'Safest';
          color = 'green';
        } else if (route.id === sortedByTime[0].id) {
          name = 'Fastest';
          color = '#0a7ea4';
        } else {
          name = 'Balanced';
          color = 'purple';
        }
        
        return { ...route, name, color };
      });

      return finalRoutes;

    } catch (error) {
      logger.error('Failed to get safe routes:', error);
      throw new Error('Failed to fetch safe routes');
    }
  }

  // Calculate safety score based on crime data and lighting
  async calculateSafetyScore(path) {
    try {
      const CrimeData = require('../models/CrimeData');
      
      if (!path || path.length === 0) return 5; // Default neutral score
      
      let totalRisk = 0;
      let pointsAnalyzed = 0;
      
      // Sample points along the route (every 5th point to avoid too many queries)
      const samplePoints = path.filter((_, index) => index % 5 === 0);
      
      for (const point of samplePoints) {
        // Find crime data within 0.01 degree radius (roughly 1km)
        const nearbyData = await CrimeData.find({
          latitude: { 
            $gte: point.latitude - 0.01, 
            $lte: point.latitude + 0.01 
          },
          longitude: { 
            $gte: point.longitude - 0.01, 
            $lte: point.longitude + 0.01 
          }
        }).limit(10);
        
        if (nearbyData.length > 0) {
          const avgRisk = nearbyData.reduce((sum, data) => sum + (data.riskScore || 50), 0) / nearbyData.length;
          totalRisk += avgRisk;
          pointsAnalyzed++;
        }
      }
      
      if (pointsAnalyzed === 0) return 7; // Default good score if no data
      
      const avgRisk = totalRisk / pointsAnalyzed;
      // Convert risk (0-100) to safety score (1-10, higher is safer)
      return Math.max(1, Math.min(10, Math.round(10 - (avgRisk / 10))));
      
    } catch (error) {
      logger.error('Safety score calculation failed:', error);
      return 5; // Default neutral score
    }
  }

  // Get route name based on safety and duration
  getRouteName(index, safetyScore, durationValue) {
    if (index === 0) {
      return safetyScore >= 8 ? 'Safest' : 'Fastest';
    } else if (index === 1) {
      return safetyScore >= 6 ? 'Balanced' : 'Alternative';
    } else {
      return 'Alternative';
    }
  }

  // Get route color based on safety
  getRouteColor(index, safetyScore) {
    if (safetyScore >= 8) return 'green';   // Safe
    if (safetyScore >= 6) return 'purple';  // Balanced
    return '#0a7ea4';                       // Default/Fast
  }
}

module.exports = GoogleMapsService;
