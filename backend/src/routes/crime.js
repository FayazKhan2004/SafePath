const express = require('express');
const { body, validationResult, query } = require('express-validator');
const CrimeData = require('../models/CrimeData');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { protect, authorize } = require('../middleware/auth');
const { findNearbyLocations } = require('../utils/geoUtils');

const router = express.Router();

// @desc    Get crime data for a specific area
// @route   GET /api/v1/crime/area
// @access  Private
router.get('/area', protect, [
  query('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  query('radius').optional().isInt({ min: 1, max: 50 }).withMessage('Radius must be between 1 and 50 km'),
  query('crimeType').optional().isString(),
  query('severity').optional().isIn(['low', 'medium', 'high', 'very_high']),
  query('timeRange').optional().isInt({ min: 1, max: 365 }).withMessage('Time range must be between 1 and 365 days')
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
    radius = 5,
    crimeType,
    severity,
    timeRange = 30
  } = req.query;

  try {
    const query = {
      'location.coordinates': {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          $maxDistance: radius * 1000 // Convert km to meters
        }
      },
      reportedDate: {
        $gte: new Date(Date.now() - timeRange * 24 * 60 * 60 * 1000)
      }
    };

    if (crimeType) query.crimeType = crimeType;
    if (severity) query.severity = severity;

    const crimeData = await CrimeData.find(query).sort({ reportedDate: -1 });

    // Calculate statistics
    const stats = {
      totalIncidents: crimeData.length,
      crimeTypes: {},
      severityLevels: {},
      averageRiskScore: 0,
      hotspots: []
    };

    crimeData.forEach(crime => {
      stats.crimeTypes[crime.crimeType] = (stats.crimeTypes[crime.crimeType] || 0) + 1;
      stats.severityLevels[crime.severity] = (stats.severityLevels[crime.severity] || 0) + 1;
      stats.averageRiskScore += crime.calculateRiskScore();
    });

    if (crimeData.length > 0) {
      stats.averageRiskScore = Math.round(stats.averageRiskScore / crimeData.length);
    }

    res.status(200).json({
      success: true,
      data: {
        crimeData,
        statistics: stats,
        searchParameters: {
          center: [latitude, longitude],
          radius,
          timeRange,
          crimeType,
          severity
        }
      }
    });

  } catch (error) {
    logger.error('Error fetching crime data:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch crime data'
    });
  }
}));

// @desc    Get crime statistics and trends
// @route   GET /api/v1/crime/statistics
// @access  Private
router.get('/statistics', protect, [
  query('district').optional().isString(),
  query('timeRange').optional().isInt({ min: 1, max: 365 }),
  query('groupBy').optional().isIn(['day', 'week', 'month'])
], asyncHandler(async (req, res) => {
  const {
    district,
    timeRange = 30,
    groupBy = 'week'
  } = req.query;

  try {
    const matchConditions = {
      reportedDate: {
        $gte: new Date(Date.now() - timeRange * 24 * 60 * 60 * 1000)
      }
    };

    if (district) matchConditions['location.district'] = district;

    // Aggregate crime data by time periods
    let groupByFormat;
    switch (groupBy) {
      case 'day':
        groupByFormat = { $dateToString: { format: "%Y-%m-%d", date: "$reportedDate" } };
        break;
      case 'month':
        groupByFormat = { $dateToString: { format: "%Y-%m", date: "$reportedDate" } };
        break;
      default: // week
        groupByFormat = { 
          $dateToString: { 
            format: "%Y-%U", 
            date: "$reportedDate" 
          } 
        };
    }

    const trends = await CrimeData.aggregate([
      { $match: matchConditions },
      {
        $group: {
          _id: {
            period: groupByFormat,
            crimeType: '$crimeType'
          },
          count: { $sum: '$crimeCount' },
          avgRiskScore: { $avg: { $multiply: ['$crimeCount', 10] } },
          incidents: { $push: '$$ROOT' }
        }
      },
      { $sort: { '_id.period': 1 } }
    ]);

    // Overall statistics
    const overallStats = await CrimeData.aggregate([
      { $match: matchConditions },
      {
        $group: {
          _id: null,
          totalIncidents: { $sum: '$crimeCount' },
          avgLightingScore: { $avg: '$lightingScore' },
          crimeTypes: { $addToSet: '$crimeType' },
          severityDistribution: {
            $push: '$severity'
          }
        }
      }
    ]);

    res.status(200).json({
      success: true,
      data: {
        trends,
        overallStats: overallStats[0] || {},
        parameters: {
          district,
          timeRange,
          groupBy
        }
      }
    });

  } catch (error) {
    logger.error('Error fetching crime statistics:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch crime statistics'
    });
  }
}));

// @desc    Get crime hotspots
// @route   GET /api/v1/crime/hotspots
// @access  Private
router.get('/hotspots', protect, [
  query('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  query('radius').optional().isInt({ min: 1, max: 50 }).withMessage('Radius must be between 1 and 50 km')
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
    radius = 10
  } = req.query;

  try {
    // Find crime hotspots using aggregation
    const hotspots = await CrimeData.aggregate([
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [parseFloat(longitude), parseFloat(latitude)]
          },
          distanceField: "distance",
          maxDistance: radius * 1000,
          spherical: true
        }
      },
      {
        $group: {
          _id: {
            // Group by approximate location (rounded coordinates)
            lat: { $round: [{ $arrayElemAt: ["$location.coordinates", 1] }, 3] },
            lng: { $round: [{ $arrayElemAt: ["$location.coordinates", 0] }, 3] }
          },
          crimeCount: { $sum: '$crimeCount' },
          avgSeverity: { $avg: { $switch: {
            branches: [
              { case: { $eq: ['$severity', 'low'] }, then: 1 },
              { case: { $eq: ['$severity', 'medium'] }, then: 2 },
              { case: { $eq: ['$severity', 'high'] }, then: 3 },
              { case: { $eq: ['$severity', 'very_high'] }, then: 4 }
            ],
            default: 2
          }}},
          crimeTypes: { $addToSet: '$crimeType' },
          avgLightingScore: { $avg: '$lightingScore' },
          incidents: { $push: '$$ROOT' }
        }
      },
      {
        $match: {
          crimeCount: { $gte: 3 } // Only areas with 3+ incidents
        }
      },
      {
        $addFields: {
          riskLevel: {
            $switch: {
              branches: [
                { case: { $and: [{ $gte: ['$crimeCount', 10] }, { $gte: ['$avgSeverity', 3] }] }, then: 'very_high' },
                { case: { $and: [{ $gte: ['$crimeCount', 5] }, { $gte: ['$avgSeverity', 2] }] }, then: 'high' },
                { case: { $gte: ['$crimeCount', 3] }, then: 'medium' }
              ],
              default: 'low'
            }
          }
        }
      },
      { $sort: { crimeCount: -1 } },
      { $limit: 20 }
    ]);

    res.status(200).json({
      success: true,
      data: {
        hotspots,
        searchCenter: [latitude, longitude],
        searchRadius: radius,
        analysisTime: new Date()
      }
    });

  } catch (error) {
    logger.error('Error fetching crime hotspots:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch crime hotspots'
    });
  }
}));

// @desc    Add crime data (Admin only)
// @route   POST /api/v1/crime
// @access  Private (Admin)
router.post('/', protect, authorize('admin'), [
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('crimeType').isIn([
    'murder', 'attempt_to_murder', 'rape', 'dacoity', 'robbery', 
    'burglary_day', 'burglary_night', 'theft', 'chain_snatching',
    'house_theft', 'servant_theft', 'riots', 'hurt', 'molestation',
    'cyber_crime', 'harassment', 'domestic_violence', 'fraud'
  ]).withMessage('Invalid crime type'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'very_high']),
  body('timeOfDay').isIn(['morning', 'afternoon', 'evening', 'night']),
  body('lightingScore').optional().isInt({ min: 0, max: 10 })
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
    crimeType,
    severity = 'medium',
    timeOfDay,
    district,
    area,
    landmark,
    lightingScore = 5,
    crowdDensity,
    historicalIncidents = 0,
    additionalData = {}
  } = req.body;

  const crimeData = await CrimeData.create({
    location: {
      coordinates: [longitude, latitude],
      district,
      area,
      landmark
    },
    crimeType,
    severity,
    timeOfDay,
    dayOfWeek: new Date().toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase(),
    lightingScore,
    crowdDensity,
    historicalIncidents,
    source: 'official',
    additionalData
  });

  logger.info(`Crime data added by admin ${req.user.email}: ${crimeType} at ${latitude}, ${longitude}`);

  res.status(201).json({
    success: true,
    message: 'Crime data added successfully',
    data: { crimeData }
  });
}));

// @desc    Update crime data verification status
// @route   PUT /api/v1/crime/:id/verify
// @access  Private (Admin)
router.put('/:id/verify', protect, authorize('admin'), [
  body('isVerified').isBoolean().withMessage('isVerified must be a boolean'),
  body('verificationScore').optional().isFloat({ min: 0, max: 1 })
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { isVerified, verificationScore } = req.body;

  const crimeData = await CrimeData.findById(req.params.id);

  if (!crimeData) {
    return res.status(404).json({
      success: false,
      error: 'Crime data not found'
    });
  }

  crimeData.isVerified = isVerified;
  if (verificationScore !== undefined) {
    crimeData.verificationScore = verificationScore;
  }

  await crimeData.save();

  logger.info(`Crime data verification updated by admin ${req.user.email}: ${req.params.id}`);

  res.status(200).json({
    success: true,
    message: 'Crime data verification updated successfully',
    data: { crimeData }
  });
}));

module.exports = router;
