const express = require('express');
const { body, validationResult, query } = require('express-validator');
const aiService = require('../services/aiService');
const crimeAnalysisService = require('../services/crimeAnalysisService');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { protect } = require('../middleware/auth');

const router = express.Router();

// @desc    Analyze audio/video for emergency detection
// @route   POST /api/v1/ai/analyze-emergency
// @access  Private
router.post('/analyze-emergency', protect, [
  body('audioTranscript').optional().isString(),
  body('imageDescription').optional().isString(),
  body('location').optional().isObject(),
  body('context').optional().isObject()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { audioTranscript, imageDescription, location, context } = req.body;

  if (!audioTranscript && !imageDescription) {
    return res.status(400).json({
      success: false,
      error: 'Either audio transcript or image description is required'
    });
  }

  try {
    const analysis = await aiService.analyzeEmergencyRecording(
      audioTranscript,
      imageDescription,
      {
        ...context,
        userId: req.user.id,
        userLocation: location || req.user.location,
        timestamp: new Date()
      }
    );

    logger.info(`AI emergency analysis completed for user ${req.user.email}: threat level ${analysis.threatLevel}`);

    res.status(200).json({
      success: true,
      message: 'Emergency analysis completed',
      data: { analysis }
    });

  } catch (error) {
    logger.error('Error in AI emergency analysis:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze emergency situation'
    });
  }
}));

// @desc    Get personalized safety tips
// @route   POST /api/v1/ai/safety-tips
// @access  Private
router.post('/safety-tips', protect, [
  body('location').optional().isString(),
  body('timeOfDay').optional().isIn(['morning', 'afternoon', 'evening', 'night']),
  body('riskFactors').optional().isArray()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { 
    location = req.user.location?.address || 'current location',
    timeOfDay = getCurrentTimeOfDay(),
    riskFactors = []
  } = req.body;

  try {
    const tips = await aiService.generateSafetyTips(location, timeOfDay, riskFactors);

    res.status(200).json({
      success: true,
      message: 'Safety tips generated successfully',
      data: {
        tips,
        context: {
          location,
          timeOfDay,
          riskFactors
        }
      }
    });

  } catch (error) {
    logger.error('Error generating safety tips:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate safety tips'
    });
  }
}));

// @desc    Predict crime risk for a location
// @route   POST /api/v1/ai/crime-prediction
// @access  Private
router.post('/crime-prediction', protect, [
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('timeOfDay').optional().isInt({ min: 0, max: 23 }),
  body('dayOfWeek').optional().isInt({ min: 0, max: 6 }),
  body('lightingScore').optional().isInt({ min: 0, max: 10 }),
  body('historicalIncidents').optional().isInt({ min: 0 })
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { 
    latitude, 
    longitude, 
    timeOfDay = new Date().getHours(),
    dayOfWeek = new Date().getDay(),
    lightingScore = 5,
    historicalIncidents = 0
  } = req.body;

  try {
    const prediction = await crimeAnalysisService.predictCrimeRisk(
      latitude,
      longitude,
      timeOfDay,
      dayOfWeek,
      lightingScore,
      historicalIncidents
    );

    res.status(200).json({
      success: true,
      message: 'Crime risk prediction completed',
      data: {
        prediction,
        location: { latitude, longitude },
        analysisTime: new Date()
      }
    });

  } catch (error) {
    logger.error('Error predicting crime risk:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to predict crime risk'
    });
  }
}));

// @desc    Analyze route safety
// @route   POST /api/v1/ai/route-safety
// @access  Private
router.post('/route-safety', protect, [
  body('waypoints').isArray().withMessage('Waypoints must be an array'),
  body('waypoints.*.lat').isFloat({ min: -90, max: 90 }),
  body('waypoints.*.lng').isFloat({ min: -180, max: 180 })
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { waypoints } = req.body;

  if (waypoints.length < 2) {
    return res.status(400).json({
      success: false,
      error: 'At least 2 waypoints are required'
    });
  }

  try {
    const safetyAnalysis = await crimeAnalysisService.calculateRouteSafety(waypoints);

    res.status(200).json({
      success: true,
      message: 'Route safety analysis completed',
      data: {
        safetyAnalysis,
        totalWaypoints: waypoints.length,
        analysisTime: new Date()
      }
    });

  } catch (error) {
    logger.error('Error analyzing route safety:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to analyze route safety'
    });
  }
}));

// @desc    Validate incident report
// @route   POST /api/v1/ai/validate-report
// @access  Private
router.post('/validate-report', protect, [
  body('reportText').notEmpty().withMessage('Report text is required'),
  body('location').notEmpty().withMessage('Location is required'),
  body('context').optional().isObject()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { reportText, location, context = {} } = req.body;

  try {
    const validation = await aiService.validateIncidentReport(
      reportText,
      location,
      {
        ...context,
        reporterId: req.user.id,
        reporterHistory: {
          totalReports: 0, // You can query this from database
          verifiedReports: 0,
          falseReports: 0
        }
      }
    );

    res.status(200).json({
      success: true,
      message: 'Report validation completed',
      data: {
        validation,
        reportSummary: {
          location,
          reportLength: reportText.length,
          validationTime: new Date()
        }
      }
    });

  } catch (error) {
    logger.error('Error validating incident report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to validate incident report'
    });
  }
}));

// @desc    Generate emergency response plan
// @route   POST /api/v1/ai/emergency-response
// @access  Private
router.post('/emergency-response', protect, [
  body('emergencyType').isIn([
    'medical', 'accident', 'harassment', 'theft', 'assault', 
    'fire', 'natural_disaster', 'other'
  ]).withMessage('Invalid emergency type'),
  body('location').notEmpty().withMessage('Location is required'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'critical'])
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { emergencyType, location, severity = 'medium' } = req.body;

  try {
    const userProfile = {
      name: req.user.name,
      phone: req.user.phone,
      medicalInfo: req.user.medicalInfo,
      emergencyContacts: req.user.emergencyContacts,
      location: req.user.location
    };

    const responsePlan = await aiService.generateEmergencyResponse(
      emergencyType,
      location,
      userProfile
    );

    res.status(200).json({
      success: true,
      message: 'Emergency response plan generated',
      data: {
        responsePlan,
        emergency: {
          type: emergencyType,
          location,
          severity
        },
        generatedAt: new Date()
      }
    });

  } catch (error) {
    logger.error('Error generating emergency response plan:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to generate emergency response plan'
    });
  }
}));

// @desc    Chat with AI assistant
// @route   POST /api/v1/ai/chat
// @access  Private
router.post('/chat', protect, [
  body('message').notEmpty().withMessage('Message is required'),
  body('context').optional().isObject()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { message, context = {} } = req.body;

  try {
    // This is a simple implementation - you can enhance this with more sophisticated chat handling
    const safetyKeywords = ['safe', 'danger', 'help', 'emergency', 'scared', 'lost'];
    const isSafetyRelated = safetyKeywords.some(keyword => 
      message.toLowerCase().includes(keyword)
    );

    let response;
    if (isSafetyRelated) {
      // Generate safety-focused response
      response = await aiService.generateSafetyTips(
        context.location || 'your current location',
        getCurrentTimeOfDay(),
        ['general_safety']
      );
      
      response = {
        message: "I understand you have safety concerns. Here are some tips that might help:",
        tips: response,
        type: 'safety_assistance'
      };
    } else {
      // General chat response
      response = {
        message: "I'm here to help with your safety needs. You can ask me about route safety, emergency procedures, or safety tips for your area.",
        type: 'general_assistance'
      };
    }

    res.status(200).json({
      success: true,
      data: {
        response,
        userMessage: message,
        timestamp: new Date()
      }
    });

  } catch (error) {
    logger.error('Error in AI chat:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to process chat message'
    });
  }
}));

// Helper function to get current time of day
function getCurrentTimeOfDay() {
  const hour = new Date().getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'afternoon';
  if (hour >= 17 && hour < 21) return 'evening';
  return 'night';
}

module.exports = router;
