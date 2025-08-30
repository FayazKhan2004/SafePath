const tf = require('@tensorflow/tfjs-node');
const CrimeData = require('../models/CrimeData');
const logger = require('../utils/logger');
const csv = require('csv-parser');
const fs = require('fs');
const path = require('path');

class CrimeAnalysisService {
  constructor() {
    this.model = null;
    this.isTraining = false;
    this.trainingData = [];
    this.features = [];
    this.labels = [];
  }

  async initializeModel() {
    try {
      logger.info('🧠 Initializing Crime Analysis ML Model...');
      
      // Try to load existing model
      const modelPath = path.join(__dirname, '../../models/crime-prediction-model.json');
      if (fs.existsSync(modelPath)) {
        this.model = await tf.loadLayersModel(`file://${modelPath}`);
        logger.info('✅ Loaded existing crime prediction model');
      } else {
        // Load and process your CSV data
        await this.loadCrimeData();
        await this.trainModel();
        logger.info('✅ Crime prediction model initialized and trained');
      }
    } catch (error) {
      logger.error('❌ Error initializing crime analysis model:', error);
      // Create a simple fallback model
      await this.createFallbackModel();
    }
  }

  async loadCrimeData() {
    try {
      // Load Bangalore crime data with lighting
      const bengaluruCrimeFile = path.join(__dirname, '../../data/bengaluru_crime_lighting.csv');
      const crimeStats = path.join(__dirname, '../../data/Benguluru_crime.csv');
      const districtCrime = path.join(__dirname, '../../data/ka_ipc_crimes_district_2024.csv');

      if (fs.existsSync(bengaluruCrimeFile)) {
        await this.processBengaluruCrimeData(bengaluruCrimeFile);
      }

      logger.info(`📊 Loaded ${this.trainingData.length} crime data points for training`);
    } catch (error) {
      logger.error('Error loading crime data:', error);
    }
  }

  async processBengaluruCrimeData(filePath) {
    return new Promise((resolve, reject) => {
      const results = [];
      
      fs.createReadStream(filePath)
        .pipe(csv())
        .on('data', (data) => {
          // Convert CSV data to training format
          const features = [
            parseFloat(data.lat) || 0,
            parseFloat(data.lng) || 0,
            parseInt(data.crime_count) || 0,
            parseInt(data.lighting_score) || 5,
            parseInt(data.historical_incidents) || 0,
            this.getTimeOfDayScore(new Date().getHours()), // current time
            this.getDayOfWeekScore(new Date().getDay()) // current day
          ];

          // Normalize crime count to 0-1 scale for label
          const label = Math.min(parseInt(data.crime_count) / 20, 1);

          this.trainingData.push({
            features,
            label
          });

          results.push(data);
        })
        .on('end', () => {
          logger.info(`Processed ${results.length} records from Bangalore crime data`);
          resolve(results);
        })
        .on('error', reject);
    });
  }

  getTimeOfDayScore(hour) {
    // Convert hour to a score (0-1) where night hours have higher risk
    if (hour >= 22 || hour <= 5) return 1.0; // Night
    if (hour >= 18 || hour <= 8) return 0.7; // Evening/Early morning
    if (hour >= 12 && hour <= 17) return 0.4; // Afternoon
    return 0.3; // Morning
  }

  getDayOfWeekScore(day) {
    // Weekend typically has different crime patterns
    const weekendRisk = [0.8, 0.4, 0.4, 0.5, 0.6, 0.7, 0.9]; // Sun-Sat
    return weekendRisk[day] || 0.5;
  }

  async trainModel() {
    if (this.trainingData.length === 0) {
      logger.warn('No training data available');
      return;
    }

    try {
      this.isTraining = true;
      logger.info('🏋️ Training crime prediction model...');

      // Prepare training data
      const features = this.trainingData.map(d => d.features);
      const labels = this.trainingData.map(d => d.label);

      // Convert to tensors
      const xs = tf.tensor2d(features);
      const ys = tf.tensor2d(labels.map(l => [l]));

      // Create model
      this.model = tf.sequential({
        layers: [
          tf.layers.dense({ inputShape: [7], units: 32, activation: 'relu' }),
          tf.layers.dropout({ rate: 0.2 }),
          tf.layers.dense({ units: 16, activation: 'relu' }),
          tf.layers.dropout({ rate: 0.2 }),
          tf.layers.dense({ units: 8, activation: 'relu' }),
          tf.layers.dense({ units: 1, activation: 'sigmoid' })
        ]
      });

      // Compile model
      this.model.compile({
        optimizer: tf.train.adam(0.001),
        loss: 'meanSquaredError',
        metrics: ['mse']
      });

      // Train model
      await this.model.fit(xs, ys, {
        epochs: 100,
        validationSplit: 0.2,
        shuffle: true,
        verbose: 0,
        callbacks: {
          onEpochEnd: (epoch, logs) => {
            if (epoch % 20 === 0) {
              logger.info(`Epoch ${epoch}: loss = ${logs.loss.toFixed(4)}, val_loss = ${logs.val_loss.toFixed(4)}`);
            }
          }
        }
      });

      // Save model
      const modelDir = path.join(__dirname, '../../models');
      if (!fs.existsSync(modelDir)) {
        fs.mkdirSync(modelDir, { recursive: true });
      }
      
      await this.model.save(`file://${path.join(modelDir, 'crime-prediction-model')}`);
      
      // Clean up tensors
      xs.dispose();
      ys.dispose();

      logger.info('✅ Model training completed and saved');
    } catch (error) {
      logger.error('Error training model:', error);
      throw error;
    } finally {
      this.isTraining = false;
    }
  }

  async createFallbackModel() {
    logger.info('Creating fallback crime prediction model...');
    
    this.model = tf.sequential({
      layers: [
        tf.layers.dense({ inputShape: [7], units: 16, activation: 'relu' }),
        tf.layers.dense({ units: 8, activation: 'relu' }),
        tf.layers.dense({ units: 1, activation: 'sigmoid' })
      ]
    });

    this.model.compile({
      optimizer: 'adam',
      loss: 'meanSquaredError',
      metrics: ['mse']
    });

    logger.info('✅ Fallback model created');
  }

  async predictCrimeRisk(latitude, longitude, timeOfDay = new Date().getHours(), dayOfWeek = new Date().getDay(), lightingScore = 5, historicalIncidents = 0) {
    if (!this.model) {
      logger.warn('Model not initialized, using fallback calculation');
      return this.calculateFallbackRisk(latitude, longitude, timeOfDay, lightingScore, historicalIncidents);
    }

    try {
      const features = [
        latitude,
        longitude,
        0, // crime_count placeholder
        lightingScore,
        historicalIncidents,
        this.getTimeOfDayScore(timeOfDay),
        this.getDayOfWeekScore(dayOfWeek)
      ];

      const prediction = this.model.predict(tf.tensor2d([features]));
      const riskScore = await prediction.data();
      prediction.dispose();

      return {
        riskScore: riskScore[0] * 100, // Convert to percentage
        confidence: 0.8,
        factors: this.analyzeLabelRiskFactors(latitude, longitude, timeOfDay, lightingScore, historicalIncidents)
      };
    } catch (error) {
      logger.error('Error predicting crime risk:', error);
      return this.calculateFallbackRisk(latitude, longitude, timeOfDay, lightingScore, historicalIncidents);
    }
  }

  calculateFallbackRisk(latitude, longitude, timeOfDay, lightingScore, historicalIncidents) {
    let riskScore = 20; // Base risk

    // Time of day factor
    if (timeOfDay >= 22 || timeOfDay <= 5) riskScore += 30; // Night
    else if (timeOfDay >= 18 || timeOfDay <= 8) riskScore += 15; // Evening/Early morning

    // Lighting factor (inverse relationship)
    riskScore += (10 - lightingScore) * 3;

    // Historical incidents factor
    riskScore += historicalIncidents * 5;

    // Ensure score is within 0-100 range
    riskScore = Math.max(0, Math.min(100, riskScore));

    return {
      riskScore,
      confidence: 0.6,
      factors: this.analyzeLabelRiskFactors(latitude, longitude, timeOfDay, lightingScore, historicalIncidents)
    };
  }

  analyzeLabelRiskFactors(latitude, longitude, timeOfDay, lightingScore, historicalIncidents) {
    const factors = [];

    if (timeOfDay >= 22 || timeOfDay <= 5) {
      factors.push({ type: 'time', severity: 'high', description: 'Late night hours increase risk' });
    }

    if (lightingScore < 4) {
      factors.push({ type: 'lighting', severity: 'medium', description: 'Poor lighting conditions' });
    }

    if (historicalIncidents > 3) {
      factors.push({ type: 'history', severity: 'high', description: 'Multiple historical incidents in area' });
    }

    return factors;
  }

  async calculateRouteSafety(waypoints) {
    if (!waypoints || waypoints.length === 0) {
      return { overallSafety: 50, riskSegments: [] };
    }

    const riskSegments = [];
    let totalRisk = 0;

    for (let i = 0; i < waypoints.length; i++) {
      const point = waypoints[i];
      const prediction = await this.predictCrimeRisk(
        point.lat || point.latitude,
        point.lng || point.longitude
      );

      riskSegments.push({
        index: i,
        coordinates: [point.lng || point.longitude, point.lat || point.latitude],
        riskScore: prediction.riskScore,
        factors: prediction.factors
      });

      totalRisk += prediction.riskScore;
    }

    const overallSafety = Math.max(0, 100 - (totalRisk / waypoints.length));

    return {
      overallSafety: Math.round(overallSafety),
      riskSegments,
      recommendation: overallSafety > 70 ? 'safe' : overallSafety > 40 ? 'moderate' : 'high_risk'
    };
  }

  async updateModelWithNewData(newIncidents) {
    if (!newIncidents || newIncidents.length === 0) return;

    logger.info('📈 Updating model with new incident data...');
    
    // Add new data to training set
    for (const incident of newIncidents) {
      const features = [
        incident.location.coordinates[1], // latitude
        incident.location.coordinates[0], // longitude
        1, // crime occurred
        incident.lightingScore || 5,
        incident.historicalIncidents || 0,
        this.getTimeOfDayScore(new Date(incident.createdAt).getHours()),
        this.getDayOfWeekScore(new Date(incident.createdAt).getDay())
      ];

      this.trainingData.push({
        features,
        label: incident.severity === 'high' ? 0.9 : incident.severity === 'medium' ? 0.6 : 0.3
      });
    }

    // Retrain if we have enough new data
    if (newIncidents.length >= 10 && !this.isTraining) {
      await this.trainModel();
    }
  }
}

module.exports = new CrimeAnalysisService();
