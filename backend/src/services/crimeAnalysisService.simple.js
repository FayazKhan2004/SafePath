const CrimeData = require('../models/CrimeData');
const logger = require('../utils/logger');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');

class CrimeAnalysisService {
  constructor() {
    this.crimeDataCache = [];
    this.hotspots = [];
    this.isInitialized = false;
  }

  async initializeService() {
    try {
      logger.info('🔍 Initializing Crime Analysis Service...');
      
      // Load and process your CSV data
      await this.loadCrimeData();
      await this.calculateHotspots();
      this.isInitialized = true;
      logger.info('✅ Crime analysis service initialized');
    } catch (error) {
      logger.error('Error initializing crime analysis service:', error);
      throw error;
    }
  }

  async loadCrimeData() {
    try {
      logger.info('📊 Loading crime data from CSV files...');
      
      const dataFolder = path.join(__dirname, '../../data');
      const csvFiles = [
        'bengaluru_crime_lighting.csv',
        'Benguluru_crime.csv',
        'ka_ipc_crimes_district_2024.csv',
        'Statewise_crime.csv'
      ];

      for (const fileName of csvFiles) {
        const filePath = path.join(dataFolder, fileName);
        if (fs.existsSync(filePath)) {
          await this.processCsvFile(filePath);
          logger.info(`✅ Processed ${fileName}`);
        } else {
          logger.warn(`⚠️  CSV file not found: ${fileName}`);
        }
      }

      logger.info(`📊 Loaded ${this.crimeDataCache.length} crime records`);
    } catch (error) {
      logger.error('Error loading crime data:', error);
      throw error;
    }
  }

  async processCsvFile(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          // Process and normalize data
          const processedData = this.normalizeData(data);
          if (processedData) {
            results.push(processedData);
          }
        })
        .on('end', () => {
          this.crimeDataCache = this.crimeDataCache.concat(results);
          resolve(results);
        })
        .on('error', reject);
    });
  }

  normalizeData(rawData) {
    try {
      // Extract common fields with flexible key matching
      const data = {};
      
      // Location fields
      data.latitude = this.extractValue(rawData, ['latitude', 'lat', 'Latitude', 'LAT']);
      data.longitude = this.extractValue(rawData, ['longitude', 'lng', 'lon', 'Longitude', 'LNG', 'LON']);
      data.district = this.extractValue(rawData, ['district', 'District', 'DISTRICT']);
      data.area = this.extractValue(rawData, ['area', 'Area', 'AREA', 'location', 'Location']);
      
      // Crime details
      data.crimeType = this.extractValue(rawData, ['crime_type', 'Crime_Type', 'crime', 'Crime']);
      data.date = this.extractValue(rawData, ['date', 'Date', 'DATE', 'incident_date']);
      data.time = this.extractValue(rawData, ['time', 'Time', 'TIME', 'incident_time']);
      
      // Safety factors
      data.lighting = this.extractValue(rawData, ['lighting', 'Lighting', 'street_lighting']);
      
      // Skip if no location data
      if (!data.latitude || !data.longitude) {
        return null;
      }

      data.latitude = parseFloat(data.latitude);
      data.longitude = parseFloat(data.longitude);
      
      return data;
    } catch (error) {
      return null;
    }
  }

  extractValue(obj, keys) {
    for (const key of keys) {
      if (obj[key] !== undefined && obj[key] !== null && obj[key] !== '') {
        return obj[key];
      }
    }
    return null;
  }

  async calculateHotspots() {
    try {
      logger.info('🎯 Calculating crime hotspots...');
      
      // Group crimes by geographical areas
      const areaGroups = {};
      
      this.crimeDataCache.forEach(crime => {
        if (crime.latitude && crime.longitude) {
          // Create grid cells (0.01 degree = ~1km)
          const gridLat = Math.floor(crime.latitude * 100) / 100;
          const gridLon = Math.floor(crime.longitude * 100) / 100;
          const gridKey = `${gridLat},${gridLon}`;
          
          if (!areaGroups[gridKey]) {
            areaGroups[gridKey] = {
              latitude: gridLat,
              longitude: gridLon,
              crimes: [],
              count: 0,
              riskScore: 0
            };
          }
          
          areaGroups[gridKey].crimes.push(crime);
          areaGroups[gridKey].count++;
        }
      });

      // Calculate risk scores and identify hotspots
      this.hotspots = Object.values(areaGroups)
        .map(area => {
          area.riskScore = this.calculateRiskScore(area);
          return area;
        })
        .filter(area => area.count >= 5) // Minimum 5 crimes to be a hotspot
        .sort((a, b) => b.riskScore - a.riskScore)
        .slice(0, 100); // Top 100 hotspots

      logger.info(`🎯 Identified ${this.hotspots.length} crime hotspots`);
    } catch (error) {
      logger.error('Error calculating hotspots:', error);
      throw error;
    }
  }

  calculateRiskScore(area) {
    let score = area.count; // Base score from crime frequency
    
    // Time-based weighting (recent crimes weighted higher)
    const now = new Date();
    area.crimes.forEach(crime => {
      if (crime.date) {
        const crimeDate = new Date(crime.date);
        const daysDiff = (now - crimeDate) / (1000 * 60 * 60 * 24);
        
        if (daysDiff <= 30) score += 5; // Recent crime
        else if (daysDiff <= 90) score += 2;
        else if (daysDiff <= 365) score += 1;
      }
    });
    
    // Crime type weighting
    const highRiskCrimes = ['murder', 'rape', 'robbery', 'assault'];
    area.crimes.forEach(crime => {
      if (crime.crimeType) {
        const crimeType = crime.crimeType.toLowerCase();
        if (highRiskCrimes.some(risk => crimeType.includes(risk))) {
          score += 10;
        }
      }
    });
    
    // Poor lighting penalty
    const poorLighting = area.crimes.filter(c => 
      c.lighting && c.lighting.toLowerCase().includes('poor')
    ).length;
    score += poorLighting * 2;
    
    return score;
  }

  async analyzeRoute(waypoints) {
    try {
      if (!this.isInitialized) {
        await this.initializeService();
      }

      logger.info(`🛣️  Analyzing route safety for ${waypoints.length} waypoints`);
      
      const routeAnalysis = {
        overallRisk: 0,
        riskSegments: [],
        warnings: [],
        safetyTips: []
      };

      for (let i = 0; i < waypoints.length - 1; i++) {
        const start = waypoints[i];
        const end = waypoints[i + 1];
        
        const segmentRisk = await this.analyzeRouteSegment(start, end);
        routeAnalysis.riskSegments.push(segmentRisk);
        routeAnalysis.overallRisk += segmentRisk.riskScore;
      }

      routeAnalysis.overallRisk = routeAnalysis.overallRisk / routeAnalysis.riskSegments.length;
      
      // Generate warnings and tips
      this.generateSafetyWarnings(routeAnalysis);
      this.generateSafetyTips(routeAnalysis);

      return routeAnalysis;
    } catch (error) {
      logger.error('Error analyzing route:', error);
      throw error;
    }
  }

  async analyzeRouteSegment(start, end) {
    const segment = {
      start,
      end,
      riskScore: 0,
      nearbyHotspots: [],
      warnings: []
    };

    // Check for nearby hotspots
    this.hotspots.forEach(hotspot => {
      const distanceToStart = this.calculateDistance(start, hotspot);
      const distanceToEnd = this.calculateDistance(end, hotspot);
      
      if (distanceToStart <= 1 || distanceToEnd <= 1) { // Within 1km
        segment.nearbyHotspots.push({
          ...hotspot,
          distance: Math.min(distanceToStart, distanceToEnd)
        });
        segment.riskScore += hotspot.riskScore * (1 - Math.min(distanceToStart, distanceToEnd));
      }
    });

    // Time-based risk adjustment
    const currentHour = new Date().getHours();
    if (currentHour >= 22 || currentHour <= 6) {
      segment.riskScore *= 1.5; // 50% higher risk at night
    }

    return segment;
  }

  calculateDistance(point1, point2) {
    const R = 6371; // Earth's radius in km
    const dLat = (point2.latitude - point1.latitude) * Math.PI / 180;
    const dLon = (point2.longitude - point1.longitude) * Math.PI / 180;
    const a = Math.sin(dLat/2) * Math.sin(dLat/2) +
              Math.cos(point1.latitude * Math.PI / 180) * Math.cos(point2.latitude * Math.PI / 180) *
              Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  }

  generateSafetyWarnings(analysis) {
    analysis.warnings = [];
    
    if (analysis.overallRisk > 50) {
      analysis.warnings.push({
        type: 'high_risk',
        message: 'This route passes through high-risk areas. Consider using an alternative route.',
        severity: 'high'
      });
    }

    const nightTime = new Date().getHours();
    if (nightTime >= 22 || nightTime <= 6) {
      analysis.warnings.push({
        type: 'night_travel',
        message: 'Traveling at night increases safety risks. Stay alert and consider traveling with others.',
        severity: 'medium'
      });
    }

    // Check for hotspots along route
    const highRiskHotspots = analysis.riskSegments
      .flatMap(segment => segment.nearbyHotspots)
      .filter(hotspot => hotspot.riskScore > 30);

    if (highRiskHotspots.length > 0) {
      analysis.warnings.push({
        type: 'crime_hotspot',
        message: `Route passes near ${highRiskHotspots.length} crime hotspot(s). Exercise extra caution.`,
        severity: 'medium'
      });
    }
  }

  generateSafetyTips(analysis) {
    analysis.safetyTips = [
      'Keep your phone charged and share your live location with trusted contacts',
      'Stay in well-lit areas whenever possible',
      'Trust your instincts - if something feels wrong, find help immediately',
      'Keep emergency contacts readily accessible'
    ];

    if (analysis.overallRisk > 30) {
      analysis.safetyTips.push(
        'Consider traveling with companions when possible',
        'Inform someone of your planned route and expected arrival time'
      );
    }

    const nightTime = new Date().getHours();
    if (nightTime >= 22 || nightTime <= 6) {
      analysis.safetyTips.push(
        'Carry a whistle or personal alarm',
        'Avoid wearing headphones to stay aware of surroundings'
      );
    }
  }

  async getAreaRiskScore(latitude, longitude, radius = 1) {
    try {
      if (!this.isInitialized) {
        await this.initializeService();
      }

      const nearbyHotspots = this.hotspots.filter(hotspot => {
        const distance = this.calculateDistance(
          { latitude, longitude },
          { latitude: hotspot.latitude, longitude: hotspot.longitude }
        );
        return distance <= radius;
      });

      if (nearbyHotspots.length === 0) {
        return {
          riskScore: 10, // Base risk score
          level: 'low',
          nearbyHotspots: []
        };
      }

      const totalRisk = nearbyHotspots.reduce((sum, hotspot) => sum + hotspot.riskScore, 0);
      const avgRisk = totalRisk / nearbyHotspots.length;

      let level = 'low';
      if (avgRisk > 50) level = 'high';
      else if (avgRisk > 25) level = 'medium';

      return {
        riskScore: Math.round(avgRisk),
        level,
        nearbyHotspots: nearbyHotspots.slice(0, 5) // Top 5 nearby hotspots
      };
    } catch (error) {
      logger.error('Error calculating area risk score:', error);
      throw error;
    }
  }

  async getCrimeStats() {
    try {
      if (!this.isInitialized) {
        await this.initializeService();
      }

      const stats = {
        totalCrimes: this.crimeDataCache.length,
        totalHotspots: this.hotspots.length,
        crimesByType: {},
        crimesByDistrict: {},
        recentCrimes: 0
      };

      const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

      this.crimeDataCache.forEach(crime => {
        // Count by type
        if (crime.crimeType) {
          stats.crimesByType[crime.crimeType] = (stats.crimesByType[crime.crimeType] || 0) + 1;
        }

        // Count by district
        if (crime.district) {
          stats.crimesByDistrict[crime.district] = (stats.crimesByDistrict[crime.district] || 0) + 1;
        }

        // Count recent crimes
        if (crime.date && new Date(crime.date) > thirtyDaysAgo) {
          stats.recentCrimes++;
        }
      });

      return stats;
    } catch (error) {
      logger.error('Error getting crime stats:', error);
      throw error;
    }
  }
}

module.exports = new CrimeAnalysisService();
