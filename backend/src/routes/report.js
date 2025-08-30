const express = require('express');
const { body, validationResult, query } = require('express-validator');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { protect } = require('../middleware/auth');
const aiService = require('../services/aiService');

const router = express.Router();

// Incident Report Model (you can create a separate model file for this)
const mongoose = require('mongoose');

const incidentReportSchema = new mongoose.Schema({
  reporter: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  type: {
    type: String,
    enum: ['crime', 'accident', 'harassment', 'suspicious_activity', 'safety_hazard', 'other'],
    required: true
  },
  description: {
    type: String,
    required: true,
    maxlength: [1000, 'Description cannot exceed 1000 characters']
  },
  location: {
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true,
      index: '2dsphere'
    },
    address: String,
    landmark: String
  },
  severity: {
    type: String,
    enum: ['low', 'medium', 'high', 'critical'],
    default: 'medium'
  },
  isAnonymous: {
    type: Boolean,
    default: false
  },
  mediaFiles: [String], // URLs to uploaded images/videos
  status: {
    type: String,
    enum: ['pending', 'verified', 'false_report', 'resolved'],
    default: 'pending'
  },
  verificationScore: {
    type: Number,
    min: 0,
    max: 1,
    default: 0.5
  },
  aiValidation: {
    credibilityScore: Number,
    redFlags: [String],
    keyIndicators: [String],
    confidence: Number
  },
  communityVotes: {
    helpful: { type: Number, default: 0 },
    notHelpful: { type: Number, default: 0 },
    fake: { type: Number, default: 0 }
  },
  adminNotes: String,
  resolvedAt: Date,
  resolvedBy: {
    type: mongoose.Schema.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

const IncidentReport = mongoose.model('IncidentReport', incidentReportSchema);

// @desc    Submit incident report
// @route   POST /api/v1/reports
// @access  Private
router.post('/', protect, [
  body('type').isIn(['crime', 'accident', 'harassment', 'suspicious_activity', 'safety_hazard', 'other'])
    .withMessage('Invalid incident type'),
  body('description').notEmpty().isLength({ min: 10, max: 1000 })
    .withMessage('Description must be between 10 and 1000 characters'),
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
  body('isAnonymous').optional().isBoolean()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const {
    type,
    description,
    latitude,
    longitude,
    address,
    landmark,
    severity = 'medium',
    isAnonymous = false,
    mediaFiles = []
  } = req.body;

  try {
    // Use AI to validate the report
    const aiValidation = await aiService.validateIncidentReport(
      description,
      address || `${latitude}, ${longitude}`,
      {
        reporterHistory: {
          // You can fetch reporter's history here
          totalReports: 0,
          verifiedReports: 0,
          falseReports: 0
        },
        location: { latitude, longitude },
        timestamp: new Date()
      }
    );

    // Create incident report
    const report = await IncidentReport.create({
      reporter: req.user.id,
      type,
      description,
      location: {
        coordinates: [longitude, latitude],
        address,
        landmark
      },
      severity,
      isAnonymous,
      mediaFiles,
      verificationScore: aiValidation.credibilityScore || 0.5,
      aiValidation: {
        credibilityScore: aiValidation.credibilityScore,
        redFlags: aiValidation.redFlags || [],
        keyIndicators: aiValidation.keyIndicators || [],
        confidence: aiValidation.confidence || 0.7
      }
    });

    // Populate reporter info
    await report.populate('reporter', 'name');

    // Broadcast to nearby users (within 2km) if not anonymous and credible
    if (!isAnonymous && aiValidation.credibilityScore > 0.6) {
      if (req.io) {
        req.io.emit('nearby_incident_report', {
          reportId: report._id,
          type,
          location: { latitude, longitude, address },
          severity,
          description: description.substring(0, 100) + '...',
          reportedBy: isAnonymous ? 'Anonymous' : req.user.name,
          timestamp: report.createdAt,
          distance: 'nearby' // Calculate actual distance based on user location
        });
      }
    }

    logger.info(`Incident report submitted by user ${req.user.email}: ${type} at ${latitude}, ${longitude}`);

    res.status(201).json({
      success: true,
      message: 'Incident report submitted successfully',
      data: {
        report,
        aiValidation: {
          credibilityScore: aiValidation.credibilityScore,
          isLikelyFake: aiValidation.credibilityScore < 0.3,
          confidence: aiValidation.confidence
        }
      }
    });

  } catch (error) {
    logger.error('Error submitting incident report:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to submit incident report'
    });
  }
}));

// @desc    Get nearby incident reports
// @route   GET /api/v1/reports/nearby
// @access  Private
router.get('/nearby', protect, [
  query('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  query('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  query('radius').optional().isInt({ min: 1, max: 50 }).withMessage('Radius must be between 1 and 50 km'),
  query('timeRange').optional().isInt({ min: 1, max: 30 }).withMessage('Time range must be between 1 and 30 days'),
  query('severity').optional().isIn(['low', 'medium', 'high', 'critical']),
  query('type').optional().isIn(['crime', 'accident', 'harassment', 'suspicious_activity', 'safety_hazard', 'other'])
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
    timeRange = 7,
    severity,
    type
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
      createdAt: {
        $gte: new Date(Date.now() - timeRange * 24 * 60 * 60 * 1000)
      },
      status: { $ne: 'false_report' }, // Exclude fake reports
      verificationScore: { $gte: 0.3 } // Only include reasonably credible reports
    };

    if (severity) query.severity = severity;
    if (type) query.type = type;

    const reports = await IncidentReport.find(query)
      .populate('reporter', 'name')
      .select('-aiValidation -adminNotes') // Hide sensitive validation data
      .sort({ createdAt: -1 })
      .limit(50);

    // Filter out anonymous reports' reporter info
    const filteredReports = reports.map(report => {
      if (report.isAnonymous) {
        report.reporter = { name: 'Anonymous' };
      }
      return report;
    });

    res.status(200).json({
      success: true,
      data: {
        reports: filteredReports,
        searchParams: {
          center: [latitude, longitude],
          radius,
          timeRange,
          severity,
          type
        },
        total: reports.length
      }
    });

  } catch (error) {
    logger.error('Error fetching nearby incident reports:', error);
    res.status(500).json({
      success: false,
      error: 'Failed to fetch nearby incident reports'
    });
  }
}));

// @desc    Get user's incident reports
// @route   GET /api/v1/reports/my-reports
// @access  Private
router.get('/my-reports', protect, [
  query('status').optional().isIn(['pending', 'verified', 'false_report', 'resolved']),
  query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  query('page').optional().isInt({ min: 1 }).toInt()
], asyncHandler(async (req, res) => {
  const {
    status,
    limit = 20,
    page = 1
  } = req.query;

  const query = { reporter: req.user.id };
  if (status) query.status = status;

  const skip = (page - 1) * limit;

  const reports = await IncidentReport.find(query)
    .sort({ createdAt: -1 })
    .skip(skip)
    .limit(limit);

  const total = await IncidentReport.countDocuments(query);

  res.status(200).json({
    success: true,
    data: {
      reports,
      pagination: {
        current: page,
        pages: Math.ceil(total / limit),
        total
      }
    }
  });
}));

// @desc    Vote on incident report (community validation)
// @route   POST /api/v1/reports/:id/vote
// @access  Private
router.post('/:id/vote', protect, [
  body('voteType').isIn(['helpful', 'notHelpful', 'fake']).withMessage('Invalid vote type')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { voteType } = req.body;
  const reportId = req.params.id;

  const report = await IncidentReport.findById(reportId);

  if (!report) {
    return res.status(404).json({
      success: false,
      error: 'Incident report not found'
    });
  }

  // Check if user is the reporter (can't vote on own report)
  if (report.reporter.toString() === req.user.id) {
    return res.status(400).json({
      success: false,
      error: 'Cannot vote on your own report'
    });
  }

  // Increment vote count
  report.communityVotes[voteType] += 1;

  // Adjust verification score based on community votes
  const totalVotes = report.communityVotes.helpful + report.communityVotes.notHelpful + report.communityVotes.fake;
  if (totalVotes >= 5) {
    const helpfulRatio = report.communityVotes.helpful / totalVotes;
    const fakeRatio = report.communityVotes.fake / totalVotes;
    
    if (fakeRatio > 0.6) {
      report.status = 'false_report';
      report.verificationScore = 0.1;
    } else if (helpfulRatio > 0.7) {
      report.status = 'verified';
      report.verificationScore = Math.min(report.verificationScore + 0.2, 1.0);
    }
  }

  await report.save();

  logger.info(`Vote cast on incident report ${reportId} by user ${req.user.email}: ${voteType}`);

  res.status(200).json({
    success: true,
    message: 'Vote recorded successfully',
    data: {
      reportId,
      voteType,
      communityVotes: report.communityVotes,
      newVerificationScore: report.verificationScore,
      status: report.status
    }
  });
}));

// @desc    Get incident report details
// @route   GET /api/v1/reports/:id
// @access  Private
router.get('/:id', protect, asyncHandler(async (req, res) => {
  const report = await IncidentReport.findById(req.params.id)
    .populate('reporter', 'name')
    .populate('resolvedBy', 'name role');

  if (!report) {
    return res.status(404).json({
      success: false,
      error: 'Incident report not found'
    });
  }

  // Hide reporter info if anonymous and user is not the reporter
  if (report.isAnonymous && report.reporter._id.toString() !== req.user.id) {
    report.reporter = { name: 'Anonymous' };
  }

  // Hide AI validation details unless user is admin or reporter
  if (req.user.role !== 'admin' && report.reporter._id.toString() !== req.user.id) {
    report.aiValidation = undefined;
  }

  res.status(200).json({
    success: true,
    data: { report }
  });
}));

// @desc    Update incident report status (Admin only)
// @route   PUT /api/v1/reports/:id/status
// @access  Private (Admin)
router.put('/:id/status', protect, require('../middleware/auth').authorize('admin'), [
  body('status').isIn(['pending', 'verified', 'false_report', 'resolved']).withMessage('Invalid status'),
  body('adminNotes').optional().isLength({ max: 500 }).withMessage('Admin notes cannot exceed 500 characters')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { status, adminNotes } = req.body;

  const report = await IncidentReport.findById(req.params.id);

  if (!report) {
    return res.status(404).json({
      success: false,
      error: 'Incident report not found'
    });
  }

  report.status = status;
  if (adminNotes) report.adminNotes = adminNotes;

  if (status === 'resolved') {
    report.resolvedAt = new Date();
    report.resolvedBy = req.user.id;
  }

  await report.save();

  logger.info(`Incident report status updated by admin ${req.user.email}: ${req.params.id} -> ${status}`);

  res.status(200).json({
    success: true,
    message: 'Incident report status updated successfully',
    data: { report }
  });
}));

module.exports = router;
