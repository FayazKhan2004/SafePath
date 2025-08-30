const express = require('express');
const { body, validationResult, query } = require('express-validator');
const User = require('../models/User');
const asyncHandler = require('../utils/asyncHandler');
const logger = require('../utils/logger');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

// @desc    Get user profile
// @route   GET /api/v1/users/profile
// @access  Private
router.get('/profile', protect, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');

  res.status(200).json({
    success: true,
    data: { user }
  });
}));

// @desc    Update user profile
// @route   PUT /api/v1/users/profile
// @access  Private
router.put('/profile', protect, [
  body('name').optional().isLength({ min: 2, max: 50 }).withMessage('Name must be between 2 and 50 characters'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required'),
  body('emergencyContacts').optional().isArray(),
  body('medicalInfo').optional().isObject(),
  body('preferences').optional().isObject()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const {
    name,
    phone,
    profilePicture,
    emergencyContacts,
    medicalInfo,
    preferences
  } = req.body;

  const updateFields = {};

  if (name) updateFields.name = name;
  if (phone) updateFields.phone = phone;
  if (profilePicture) updateFields.profilePicture = profilePicture;
  if (emergencyContacts) updateFields.emergencyContacts = emergencyContacts;
  if (medicalInfo) updateFields.medicalInfo = medicalInfo;
  if (preferences) updateFields.preferences = preferences;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    updateFields,
    {
      new: true,
      runValidators: true
    }
  ).select('-password');

  logger.info(`User profile updated: ${user.email}`);

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully',
    data: { user }
  });
}));

// @desc    Update user location
// @route   PUT /api/v1/users/location
// @access  Private
router.put('/location', protect, [
  body('latitude').isFloat({ min: -90, max: 90 }).withMessage('Invalid latitude'),
  body('longitude').isFloat({ min: -180, max: 180 }).withMessage('Invalid longitude'),
  body('address').optional().isString()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { latitude, longitude, address } = req.body;

  await req.user.updateLocation(longitude, latitude, address);

  // Broadcast location update to connected guardians
  if (req.io) {
    req.io.emit('guardian_location_update', {
      userId: req.user.id,
      userName: req.user.name,
      location: {
        coordinates: [longitude, latitude],
        address,
        timestamp: new Date()
      }
    });
  }

  res.status(200).json({
    success: true,
    message: 'Location updated successfully',
    data: {
      location: {
        coordinates: [longitude, latitude],
        address,
        lastUpdated: new Date()
      }
    }
  });
}));

// @desc    Add emergency contact
// @route   POST /api/v1/users/emergency-contacts
// @access  Private
router.post('/emergency-contacts', protect, [
  body('name').notEmpty().withMessage('Contact name is required'),
  body('phone').isMobilePhone().withMessage('Valid phone number is required'),
  body('relationship').notEmpty().withMessage('Relationship is required'),
  body('priority').optional().isInt({ min: 1, max: 5 }).withMessage('Priority must be between 1 and 5')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { name, phone, relationship, priority = 1 } = req.body;

  // Check if contact already exists
  const existingContact = req.user.emergencyContacts.find(
    contact => contact.phone === phone
  );

  if (existingContact) {
    return res.status(400).json({
      success: false,
      error: 'Emergency contact with this phone number already exists'
    });
  }

  req.user.emergencyContacts.push({
    name,
    phone,
    relationship,
    priority
  });

  await req.user.save();

  logger.info(`Emergency contact added for user: ${req.user.email}`);

  res.status(201).json({
    success: true,
    message: 'Emergency contact added successfully',
    data: {
      emergencyContacts: req.user.emergencyContacts
    }
  });
}));

// @desc    Update emergency contact
// @route   PUT /api/v1/users/emergency-contacts/:contactId
// @access  Private
router.put('/emergency-contacts/:contactId', protect, [
  body('name').optional().notEmpty().withMessage('Contact name cannot be empty'),
  body('phone').optional().isMobilePhone().withMessage('Valid phone number is required'),
  body('relationship').optional().notEmpty().withMessage('Relationship cannot be empty'),
  body('priority').optional().isInt({ min: 1, max: 5 }).withMessage('Priority must be between 1 and 5')
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const contactId = req.params.contactId;
  const { name, phone, relationship, priority } = req.body;

  const contact = req.user.emergencyContacts.id(contactId);

  if (!contact) {
    return res.status(404).json({
      success: false,
      error: 'Emergency contact not found'
    });
  }

  if (name) contact.name = name;
  if (phone) contact.phone = phone;
  if (relationship) contact.relationship = relationship;
  if (priority) contact.priority = priority;

  await req.user.save();

  logger.info(`Emergency contact updated for user: ${req.user.email}`);

  res.status(200).json({
    success: true,
    message: 'Emergency contact updated successfully',
    data: {
      emergencyContacts: req.user.emergencyContacts
    }
  });
}));

// @desc    Remove emergency contact
// @route   DELETE /api/v1/users/emergency-contacts/:contactId
// @access  Private
router.delete('/emergency-contacts/:contactId', protect, asyncHandler(async (req, res) => {
  const contactId = req.params.contactId;

  const contact = req.user.emergencyContacts.id(contactId);

  if (!contact) {
    return res.status(404).json({
      success: false,
      error: 'Emergency contact not found'
    });
  }

  req.user.emergencyContacts.pull(contactId);
  await req.user.save();

  logger.info(`Emergency contact removed for user: ${req.user.email}`);

  res.status(200).json({
    success: true,
    message: 'Emergency contact removed successfully',
    data: {
      emergencyContacts: req.user.emergencyContacts
    }
  });
}));

// @desc    Get nearby users (for responders)
// @route   GET /api/v1/users/nearby
// @access  Private (Responders only)
router.get('/nearby', protect, authorize('responder', 'admin'), [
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

  const { latitude, longitude, radius = 5 } = req.query;

  const nearbyUsers = await User.find({
    isActive: true,
    'location.coordinates': {
      $near: {
        $geometry: {
          type: 'Point',
          coordinates: [parseFloat(longitude), parseFloat(latitude)]
        },
        $maxDistance: radius * 1000 // Convert km to meters
      }
    }
  }).select('name phone location safetyScore');

  res.status(200).json({
    success: true,
    data: {
      users: nearbyUsers,
      searchParams: {
        center: [latitude, longitude],
        radius: radius
      }
    }
  });
}));

// @desc    Update user preferences
// @route   PUT /api/v1/users/preferences
// @access  Private
router.put('/preferences', protect, [
  body('routeType').optional().isIn(['safest', 'fastest', 'balanced']),
  body('notifications').optional().isObject(),
  body('privacy').optional().isObject()
], asyncHandler(async (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      errors: errors.array()
    });
  }

  const { routeType, notifications, privacy } = req.body;

  const updateFields = {};

  if (routeType) updateFields['preferences.routeType'] = routeType;
  if (notifications) updateFields['preferences.notifications'] = notifications;
  if (privacy) updateFields['preferences.privacy'] = privacy;

  const user = await User.findByIdAndUpdate(
    req.user.id,
    updateFields,
    {
      new: true,
      runValidators: true
    }
  ).select('-password');

  res.status(200).json({
    success: true,
    message: 'Preferences updated successfully',
    data: { preferences: user.preferences }
  });
}));

// @desc    Get user statistics
// @route   GET /api/v1/users/stats
// @access  Private
router.get('/stats', protect, asyncHandler(async (req, res) => {
  const user = await User.findById(req.user.id).select('-password');

  const stats = {
    totalTrips: user.totalTrips,
    safeTrips: user.safeTrips,
    safetyScore: user.safetyScore,
    safeTripPercentage: user.totalTrips > 0 ? Math.round((user.safeTrips / user.totalTrips) * 100) : 100,
    accountAge: Math.floor((Date.now() - user.createdAt) / (1000 * 60 * 60 * 24)), // days
    emergencyContactsCount: user.emergencyContacts.length
  };

  res.status(200).json({
    success: true,
    data: { stats }
  });
}));

// @desc    Deactivate user account
// @route   PUT /api/v1/users/deactivate
// @access  Private
router.put('/deactivate', protect, [
  body('reason').optional().isString().isLength({ max: 500 })
], asyncHandler(async (req, res) => {
  const { reason } = req.body;

  req.user.isActive = false;
  await req.user.save();

  logger.info(`User account deactivated: ${req.user.email}, reason: ${reason || 'Not specified'}`);

  res.status(200).json({
    success: true,
    message: 'Account deactivated successfully'
  });
}));

module.exports = router;
