const mongoose = require('mongoose');

const routeSchema = new mongoose.Schema({
  user: {
    type: mongoose.Schema.ObjectId,
    ref: 'User',
    required: true
  },
  origin: {
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    },
    address: String
  },
  destination: {
    coordinates: {
      type: [Number], // [longitude, latitude]
      required: true
    },
    address: String
  },
  waypoints: [{
    coordinates: {
      type: [Number] // [longitude, latitude]
    },
    address: String,
    safetyScore: Number
  }],
  routeType: {
    type: String,
    enum: ['safest', 'fastest', 'balanced'],
    required: true
  },
  safetyScore: {
    type: Number,
    min: 0,
    max: 100,
    required: true
  },
  estimatedDuration: {
    type: Number, // in minutes
    required: true
  },
  estimatedDistance: {
    type: Number, // in kilometers
    required: true
  },
  riskFactors: [{
    type: {
      type: String,
      enum: ['high_crime_area', 'poor_lighting', 'isolated_area', 'construction_zone', 'accident_prone']
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high']
    },
    location: {
      coordinates: [Number],
      description: String
    }
  }],
  safetyFeatures: [{
    type: {
      type: String,
      enum: ['police_station', 'hospital', 'cctv_coverage', 'well_lit', 'busy_area', 'public_transport']
    },
    location: {
      coordinates: [Number],
      description: String
    }
  }],
  realTimeFactors: {
    crowdDensity: {
      type: String,
      enum: ['very_low', 'low', 'medium', 'high', 'very_high']
    },
    weatherCondition: String,
    trafficLevel: {
      type: String,
      enum: ['light', 'moderate', 'heavy', 'severe']
    },
    timeOfDay: {
      type: String,
      enum: ['morning', 'afternoon', 'evening', 'night']
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  status: {
    type: String,
    enum: ['planned', 'active', 'completed', 'cancelled', 'emergency'],
    default: 'planned'
  },
  startedAt: Date,
  completedAt: Date,
  actualDuration: Number, // in minutes
  userFeedback: {
    rating: {
      type: Number,
      min: 1,
      max: 5
    },
    comment: String,
    feltSafe: Boolean
  },
  emergencyTriggered: {
    type: Boolean,
    default: false
  },
  alternativeRoutes: [{
    safetyScore: Number,
    estimatedDuration: Number,
    estimatedDistance: Number,
    routeDescription: String,
    waypoints: [{
      coordinates: [Number],
      address: String
    }]
  }]
}, {
  timestamps: true
});

// Index for user routes and geospatial queries
routeSchema.index({ user: 1, createdAt: -1 });
routeSchema.index({ "origin.coordinates": "2dsphere" });
routeSchema.index({ "destination.coordinates": "2dsphere" });
routeSchema.index({ safetyScore: -1 });

// Update real-time factors
routeSchema.methods.updateRealTimeFactors = function(factors) {
  this.realTimeFactors = { ...this.realTimeFactors, ...factors };
  this.realTimeFactors.lastUpdated = new Date();
  return this.save();
};

// Calculate dynamic safety score
routeSchema.methods.calculateDynamicSafetyScore = function() {
  let baseScore = this.safetyScore;
  
  // Adjust based on real-time factors
  const crowdDensityAdjustment = {
    'very_low': -10,
    'low': -5,
    'medium': 0,
    'high': +5,
    'very_high': +3
  };
  
  const timeAdjustment = {
    'morning': +2,
    'afternoon': +5,
    'evening': -3,
    'night': -8
  };
  
  let dynamicScore = baseScore;
  dynamicScore += crowdDensityAdjustment[this.realTimeFactors.crowdDensity] || 0;
  dynamicScore += timeAdjustment[this.realTimeFactors.timeOfDay] || 0;
  
  // Ensure score stays within bounds
  return Math.max(0, Math.min(100, dynamicScore));
};

module.exports = mongoose.model('Route', routeSchema);
