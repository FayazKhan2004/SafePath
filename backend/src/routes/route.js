const express = require('express');
const { body, validationResult, query } = require('express-validator');
const Route = require('../models/Route');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { protect } = require('../middleware/auth');
const GoogleMapsService = require('../services/googleMapsService');
const SmartVerificationService = require('../services/smartVerificationService');

const router = express.Router();
const googleMapsService = new GoogleMapsService();
const smartVerificationService = new SmartVerificationService();

// @desc    Analyze route for safety with intelligent guidance
// @route   POST /api/v1/routes/analyze
// @access  Private
router.post('/analyze', protect, [
  body('origin.latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid origin latitude'),
  body('origin.longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid origin longitude'),
  body('destination.latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid destination latitude'),
  body('destination.longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid destination longitude'),
  body('routeType').optional().isIn(['safest', 'fastest']).withMessage('Route type must be safest or fastest'),
  body('avoidTolls').optional().isBoolean(),
  body('avoidHighways').optional().isBoolean()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { origin, destination, routeType = 'safest', avoidTolls = false, avoidHighways = false } = req.body;

  try {
    logger.info(`Analyzing route for user ${req.user.id}: ${routeType} route from ${origin.latitude},${origin.longitude} to ${destination.latitude},${destination.longitude}`);

    // Get intelligent route analysis with safety scoring
    const routeAnalysis = await googleMapsService.getRouteAnalysis(
      origin,
      destination,
      { routeType, avoidTolls, avoidHighways }
    );

    if (!routeAnalysis.success) {
      return res.status(400).json({
        success: false,
        error: 'Route analysis failed',
        message: 'Unable to analyze route safety'
      });
    }

    // Save route analysis for tracking
    const routeRecord = new Route({
      user: req.user.id,
      startLocation: {
        type: 'Point',
        coordinates: [origin.longitude, origin.latitude]
      },
      endLocation: {
        type: 'Point',
        coordinates: [destination.longitude, destination.latitude]
      },
      routeType,
      preferences: { avoidTolls, avoidHighways },
      analysisResults: routeAnalysis,
      status: 'planned'
    });

    await routeRecord.save();

    res.status(200).json({
      success: true,
      data: {
        route_id: routeRecord._id,
        analysis: routeAnalysis,
        recommendations: {
          primary_route: routeAnalysis.recommendation,
          alternative_routes: routeAnalysis.routes.slice(1, 3),
          safety_tips: generateSafetyTips(routeAnalysis.recommendation),
          estimated_journey_time: routeAnalysis.recommendation.route_metadata?.duration,
          risk_assessment: categorizeTotalRisk(routeAnalysis.recommendation.safety_analysis)
        }
      }
    });

  } catch (error) {
    logger.error('Route analysis error:', error);
    res.status(500).json({
      success: false,
      error: 'Route analysis failed',
      message: error.message
    });
  }
}));

// @desc    Start journey with real-time monitoring
// @route   POST /api/v1/routes/start
// @access  Private
router.post('/start', protect, [
  body('routeId').isMongoId().withMessage('Valid route ID required'),
  body('expectedDuration').optional().isInt({ min: 1 }).withMessage('Expected duration in minutes required'),
  body('emergencyContacts').optional().isArray().withMessage('Emergency contacts must be an array'),
  body('shareLocation').optional().isBoolean()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { routeId, expectedDuration, emergencyContacts = [], shareLocation = true } = req.body;

  try {
    // Get the planned route
    const route = await Route.findById(routeId).populate('user', 'name phone emergencyContacts');
    
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    if (route.user._id.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized access to route'
      });
    }

    // Update route status and start tracking
    route.status = 'active';
    route.startedAt = new Date();
    route.expectedDuration = expectedDuration;
    route.emergencyContacts = emergencyContacts.length > 0 ? emergencyContacts : route.user.emergencyContacts;
    route.shareLocation = shareLocation;
    route.trackingData = {
      checkpoints: [],
      anomalies: [],
      verificationResponses: []
    };

    await route.save();

    // Notify guardians if location sharing is enabled
    if (shareLocation && route.emergencyContacts.length > 0) {
      await notifyGuardians(route, 'journey_started');
    }

    // Emit real-time event
    if (req.io) {
      req.io.to(`user_${req.user.id}`).emit('journey_started', {
        route_id: route._id,
        monitoring_active: true,
        expected_duration: expectedDuration
      });
    }

    logger.info(`Journey started for user ${req.user.id}, route ${route._id}`);

    res.status(200).json({
      success: true,
      data: {
        journey_id: route._id,
        status: 'active',
        monitoring_enabled: true,
        sharing_location: shareLocation,
        emergency_contacts_count: route.emergencyContacts.length,
        safety_score: route.analysisResults?.recommendation?.safety_analysis?.overall_score || 'unknown',
        message: 'Journey started with smart monitoring'
      }
    });

  } catch (error) {
    logger.error('Journey start error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to start journey',
      message: error.message
    });
  }
}));

// @desc    Update location during journey (for real-time tracking)
// @route   POST /api/v1/routes/location-update
// @access  Private
router.post('/location-update', protect, [
  body('routeId').isMongoId().withMessage('Valid route ID required'),
  body('location.latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('location.longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('speed').optional().isFloat({ min: 0 }).withMessage('Speed must be positive'),
  body('accuracy').optional().isFloat({ min: 0 }).withMessage('Accuracy must be positive'),
  body('heading').optional().isFloat({ min: 0, max: 360 }).withMessage('Heading must be 0-360 degrees')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { routeId, location, speed = 0, accuracy = 10, heading = 0 } = req.body;

  try {
    const route = await Route.findById(routeId);
    
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    if (route.user.toString() !== req.user.id) {
      return res.status(403).json({
        success: false,
        error: 'Unauthorized'
      });
    }

    // Create location update record
    const locationUpdate = {
      coordinates: [location.longitude, location.latitude],
      timestamp: new Date(),
      speed,
      accuracy,
      heading
    };

    // Add to route tracking data
    if (!route.trackingData) {
      route.trackingData = { checkpoints: [], anomalies: [], verificationResponses: [] };
    }
    
    route.trackingData.checkpoints.push(locationUpdate);
    route.currentLocation = {
      type: 'Point',
      coordinates: [location.longitude, location.latitude]
    };
    route.lastUpdateAt = new Date();

    // Analyze for movement anomalies
    const locationData = {
      userId: req.user.id,
      currentLocation: location,
      speeds: route.trackingData.checkpoints.slice(-10).map(c => c.speed),
      expectedRoute: route.analysisResults?.recommendation
    };

    const movementAnalysis = await smartVerificationService.analyzeMovementPattern(locationData);

    // Handle anomaly detection
    if (movementAnalysis.is_anomalous && movementAnalysis.requires_verification) {
      logger.warn(`Movement anomaly detected for user ${req.user.id}:`, movementAnalysis);
      
      // Add anomaly record
      route.trackingData.anomalies.push({
        timestamp: new Date(),
        anomaly_types: movementAnalysis.anomaly_types,
        confidence: movementAnalysis.confidence,
        location: locationUpdate,
        status: 'detected'
      });

      // Trigger verification request
      if (movementAnalysis.suggested_action === 'request_verification') {
        await triggerVerificationRequest(req.user.id, route._id, movementAnalysis);
      } else if (movementAnalysis.suggested_action === 'immediate_alert') {
        await triggerImmediateAlert(req.user.id, route._id, location);
      }
    }

    await route.save();

    // Real-time location sharing with guardians
    if (route.shareLocation && req.io) {
      req.io.to(`route_${route._id}_guardians`).emit('location_update', {
        user_id: req.user.id,
        location: location,
        speed: speed,
        timestamp: new Date(),
        route_progress: calculateRouteProgress(route)
      });
    }

    res.status(200).json({
      success: true,
      data: {
        location_recorded: true,
        anomaly_detected: movementAnalysis.is_anomalous,
        verification_required: movementAnalysis.requires_verification,
        route_progress: calculateRouteProgress(route),
        next_checkpoint_distance: calculateNextCheckpoint(route, location)
      }
    });

  } catch (error) {
    logger.error('Location update error:', error);
    res.status(500).json({
      success: false,
      error: 'Location update failed',
      message: error.message
    });
  }
}));

// @desc    Respond to safety verification
// @route   POST /api/v1/routes/verify-safety
// @access  Private
router.post('/verify-safety', protect, [
  body('routeId').isMongoId().withMessage('Valid route ID required'),
  body('response').isIn(['safe', 'ok', 'help', 'emergency']).withMessage('Invalid response type'),
  body('location.latitude').optional().isFloat({ min: -90, max: 90 }),
  body('location.longitude').optional().isFloat({ min: -180, max: 180 })
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { routeId, response, location } = req.body;

  try {
    const route = await Route.findById(routeId);
    
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    // Process verification response
    const context = {
      routeId: route._id,
      location: location || route.currentLocation?.coordinates,
      userId: req.user.id
    };

    const verificationResult = await smartVerificationService.processVerificationResponse(
      req.user.id, 
      response, 
      context
    );

    // Record response
    if (!route.trackingData) {
      route.trackingData = { checkpoints: [], anomalies: [], verificationResponses: [] };
    }

    route.trackingData.verificationResponses.push({
      timestamp: new Date(),
      response,
      location: location,
      result: verificationResult
    });

    await route.save();

    logger.info(`Safety verification response from user ${req.user.id}: ${response}`);

    res.status(200).json({
      success: true,
      data: {
        response_recorded: true,
        action_taken: verificationResult.action,
        message: verificationResult.message,
        escalation_cancelled: verificationResult.escalation_cancelled || false
      }
    });

  } catch (error) {
    logger.error('Safety verification error:', error);
    res.status(500).json({
      success: false,
      error: 'Verification processing failed',
      message: error.message
    });
  }
}));

// @desc    Complete journey
// @route   POST /api/v1/routes/complete
// @access  Private
router.post('/complete', protect, [
  body('routeId').isMongoId().withMessage('Valid route ID required'),
  body('rating').optional().isInt({ min: 1, max: 5 }).withMessage('Rating must be 1-5'),
  body('feedback').optional().isString().withMessage('Feedback must be a string')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { routeId, rating, feedback } = req.body;

  try {
    const route = await Route.findById(routeId);
    
    if (!route) {
      return res.status(404).json({
        success: false,
        error: 'Route not found'
      });
    }

    // Update route completion
    route.status = 'completed';
    route.completedAt = new Date();
    route.actualDuration = Math.round((new Date() - route.startedAt) / 60000); // minutes
    route.rating = rating;
    route.feedback = feedback;

    await route.save();

    // Notify guardians
    if (route.shareLocation && route.emergencyContacts.length > 0) {
      await notifyGuardians(route, 'journey_completed');
    }

    // Emit completion event
    if (req.io) {
      req.io.to(`user_${req.user.id}`).emit('journey_completed', {
        route_id: route._id,
        duration: route.actualDuration,
        status: 'safe'
      });
    }

    logger.info(`Journey completed for user ${req.user.id}, route ${route._id}`);

    res.status(200).json({
      success: true,
      data: {
        journey_completed: true,
        actual_duration: route.actualDuration,
        safety_incidents: route.trackingData?.anomalies?.length || 0,
        verifications_requested: route.trackingData?.verificationResponses?.length || 0,
        message: 'Journey completed safely'
      }
    });

  } catch (error) {
    logger.error('Journey completion error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to complete journey',
      message: error.message
    });
  }
}));

// Helper functions

function generateSafetyTips(route) {
  const tips = [];
  const safetyAnalysis = route.safety_analysis;
  
  if (!safetyAnalysis) return tips;

  if (safetyAnalysis.overall_score < 50) {
    tips.push('This route has elevated safety risks. Consider an alternative route if possible.');
  }

  if (safetyAnalysis.lighting_quality < 30) {
    tips.push('Route has poor lighting. Avoid traveling during dark hours.');
  }

  if (safetyAnalysis.high_risk_segments && safetyAnalysis.high_risk_segments.length > 0) {
    tips.push(`Route contains ${safetyAnalysis.high_risk_segments.length} high-risk area(s). Stay alert and consider sharing your location.`);
  }

  if (safetyAnalysis.real_time_factors?.active_emergencies > 0) {
    tips.push('Active emergencies reported nearby. Exercise extra caution.');
  }

  if (tips.length === 0) {
    tips.push('Route appears safe. Maintain normal safety precautions.');
  }

  return tips;
}

function categorizeTotalRisk(safetyAnalysis) {
  if (!safetyAnalysis) return 'unknown';
  
  const score = safetyAnalysis.overall_score;
  if (score >= 80) return 'low_risk';
  if (score >= 60) return 'moderate_risk';
  if (score >= 40) return 'high_risk';
  return 'very_high_risk';
}

function calculateRouteProgress(route) {
  // Calculate how far along the route the user is
  if (!route.trackingData || !route.trackingData.checkpoints.length) {
    return 0;
  }
  
  // Simplified progress calculation
  const checkpoints = route.trackingData.checkpoints.length;
  const estimatedCheckpoints = route.expectedDuration || 30; // Default 30 minute journey
  
  return Math.min(100, Math.round((checkpoints / estimatedCheckpoints) * 100));
}

function calculateNextCheckpoint(route, currentLocation) {
  // Calculate distance to next checkpoint or destination
  if (!route.endLocation) return null;
  
  const endCoords = route.endLocation.coordinates;
  const distance = calculateDistance(
    currentLocation.latitude, 
    currentLocation.longitude,
    endCoords[1], 
    endCoords[0]
  );
  
  return {
    distance_meters: Math.round(distance),
    distance_readable: distance < 1000 ? `${Math.round(distance)}m` : `${(distance/1000).toFixed(1)}km`
  };
}

function calculateDistance(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Earth's radius in meters
  const φ1 = lat1 * Math.PI/180;
  const φ2 = lat2 * Math.PI/180;
  const Δφ = (lat2-lat1) * Math.PI/180;
  const Δλ = (lon2-lon1) * Math.PI/180;

  const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
            Math.cos(φ1) * Math.cos(φ2) *
            Math.sin(Δλ/2) * Math.sin(Δλ/2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

  return R * c;
}

async function triggerVerificationRequest(userId, routeId, anomalyData) {
  // This would trigger a push notification to the mobile app
  logger.info(`Triggering verification request for user ${userId}`);
  
  // Set timeout for no response
  setTimeout(async () => {
    try {
      const route = await Route.findById(routeId);
      if (route && route.status === 'active') {
        // Check if user responded
        const recentResponses = route.trackingData?.verificationResponses?.filter(
          r => new Date() - new Date(r.timestamp) < 60000 // Last minute
        ) || [];
        
        if (recentResponses.length === 0) {
          // No response - trigger auto recording
          await smartVerificationService.processVerificationResponse(userId, 'no_response', {
            routeId,
            location: route.currentLocation?.coordinates
          });
        }
      }
    } catch (error) {
      logger.error('Verification timeout processing failed:', error);
    }
  }, 30000); // 30 second timeout
}

async function triggerImmediateAlert(userId, routeId, location) {
  logger.warn(`Triggering immediate alert for user ${userId}`);
  
  const Emergency = require('../models/Emergency');
  
  const emergency = new Emergency({
    user: userId,
    location: {
      type: 'Point',
      coordinates: [location.longitude, location.latitude]
    },
    emergencyType: 'movement_anomaly',
    status: 'active',
    severity: 'high',
    description: 'Automatic alert triggered by movement anomaly detection',
    autoDetected: true,
    routeId: routeId
  });
  
  await emergency.save();
  logger.warn(`Emergency created: ${emergency._id}`);
}

async function notifyGuardians(route, eventType) {
  // Notify emergency contacts about journey events
  logger.info(`Notifying guardians about ${eventType} for route ${route._id}`);
  
  // This would send notifications to guardians
  // Implementation depends on notification service (SMS, push notifications, etc.)
}

// @desc    Get safe, balanced, and fast routes
// @route   POST /api/v1/routes/safe
// @access  Private
router.post('/safe', protect, [
  body('origin.latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid origin latitude'),
  body('origin.longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid origin longitude'),
  body('destination').isString().withMessage('Destination address is required')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { origin, destination } = req.body;

  try {
    logger.info(`Getting safe routes for user ${req.user.id} from ${origin.latitude},${origin.longitude} to ${destination}`);

    // Get multiple route alternatives from Google Maps
    const routes = await googleMapsService.getSafeRoutes(origin, destination);

    res.status(200).json({
      success: true,
      routes
    });

  } catch (error) {
    logger.error('Safe routes error:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch safe routes'
    });
  }
}));

module.exports = router;
