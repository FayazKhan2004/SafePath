const OpenAI = require('openai');
const axios = require('axios');
const logger = require('../utils/logger');

class SmartVerificationService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY
    });
    this.verificationThresholds = {
      movement_anomaly: 0.7,
      audio_threat: 0.8,
      video_threat: 0.75,
      text_threat: 0.9
    };
  }

  // Analyze user movement patterns for anomaly detection
  async analyzeMovementPattern(locationData) {
    try {
      logger.info('Analyzing movement pattern for anomalies...');
      
      const analysis = {
        is_anomalous: false,
        anomaly_score: 0,
        anomaly_types: [],
        confidence: 0,
        requires_verification: false,
        suggested_action: 'continue'
      };

      // Check for sudden stops
      const suddenStop = this.detectSuddenStop(locationData);
      if (suddenStop.detected) {
        analysis.anomaly_score += 0.3;
        analysis.anomaly_types.push('sudden_stop');
      }

      // Check for unusual detours
      const detour = this.detectDetour(locationData);
      if (detour.detected) {
        analysis.anomaly_score += 0.4;
        analysis.anomaly_types.push('unusual_detour');
      }

      // Check for speed anomalies
      const speedAnomaly = this.detectSpeedAnomaly(locationData);
      if (speedAnomaly.detected) {
        analysis.anomaly_score += 0.3;
        analysis.anomaly_types.push('speed_anomaly');
      }

      // Check for location anomalies (off expected route)
      const locationAnomaly = this.detectLocationAnomaly(locationData);
      if (locationAnomaly.detected) {
        analysis.anomaly_score += 0.5;
        analysis.anomaly_types.push('location_anomaly');
      }

      // Determine if verification is needed
      analysis.is_anomalous = analysis.anomaly_score > this.verificationThresholds.movement_anomaly;
      analysis.requires_verification = analysis.is_anomalous;
      analysis.confidence = Math.min(analysis.anomaly_score, 1.0);

      if (analysis.is_anomalous) {
        analysis.suggested_action = analysis.anomaly_score > 0.9 ? 'immediate_alert' : 'request_verification';
        
        // Log for monitoring
        logger.warn('Movement anomaly detected:', {
          user_id: locationData.userId,
          anomaly_score: analysis.anomaly_score,
          types: analysis.anomaly_types
        });
      }

      return analysis;

    } catch (error) {
      logger.error('Movement pattern analysis failed:', error);
      return {
        is_anomalous: false,
        error: 'Analysis failed',
        requires_verification: false,
        suggested_action: 'continue'
      };
    }
  }

  // Process verification response from user
  async processVerificationResponse(userId, response, context) {
    try {
      logger.info(`Processing verification response from user ${userId}: ${response}`);

      if (response === 'safe' || response === 'ok') {
        // User confirmed they're safe
        await this.logVerificationResponse(userId, 'safe', context);
        return {
          action: 'continue_monitoring',
          escalation_cancelled: true,
          message: 'Verification confirmed - continuing normal monitoring'
        };
      }

      if (response === 'help' || response === 'emergency') {
        // User requested help
        return await this.escalateToEmergency(userId, context, 'user_requested');
      }

      // No response within timeout
      if (response === 'no_response') {
        logger.warn(`No verification response from user ${userId} - starting auto-recording`);
        return await this.initiateAutoRecording(userId, context);
      }

      return {
        action: 'continue_monitoring',
        message: 'Unknown response processed'
      };

    } catch (error) {
      logger.error('Verification response processing failed:', error);
      // Default to safety - escalate if processing fails
      return await this.escalateToEmergency(userId, context, 'processing_error');
    }
  }

  // Initiate automatic audio/video recording
  async initiateAutoRecording(userId, context) {
    try {
      logger.warn(`Initiating auto-recording for user ${userId}`);

      // Store recording session
      const recordingSession = {
        userId,
        sessionId: this.generateSessionId(),
        startTime: new Date(),
        context: context,
        status: 'recording',
        analysis_pending: true
      };

      // In a real app, this would trigger the mobile app to start recording
      // For now, we'll simulate the process
      await this.storeRecordingSession(recordingSession);

      // Start AI analysis process (would be triggered when recording data arrives)
      setTimeout(() => {
        this.processRecordingAnalysis(recordingSession.sessionId);
      }, 30000); // Analyze after 30 seconds of recording

      return {
        action: 'auto_recording_started',
        session_id: recordingSession.sessionId,
        message: 'Auto-recording initiated - will analyze for threats',
        escalation_timeline: '30_seconds'
      };

    } catch (error) {
      logger.error('Auto-recording initiation failed:', error);
      // If recording fails, immediately escalate
      return await this.escalateToEmergency(userId, context, 'recording_failed');
    }
  }

  // Analyze audio recording for threats using OpenAI
  async analyzeAudioThreat(audioData, context) {
    try {
      logger.info('Analyzing audio data for threat detection...');

      // This would typically convert audio to text first
      // For now, we'll simulate with text analysis
      const audioTranscript = await this.transcribeAudio(audioData);
      
      const prompt = `
        Analyze this audio transcript for signs of danger, harassment, or emergency situations:
        
        Transcript: "${audioTranscript}"
        
        Context: ${JSON.stringify(context)}
        
        Analyze for:
        1. Threats or aggressive language
        2. Calls for help or distress
        3. Sounds indicating physical altercation
        4. Background noise suggesting dangerous situation
        5. Signs of medical emergency
        
        Respond with JSON:
        {
          "threat_detected": boolean,
          "threat_level": "low|medium|high|critical",
          "threat_types": ["harassment", "physical_threat", "medical", "accident"],
          "confidence": 0.0-1.0,
          "key_indicators": ["specific phrases or sounds"],
          "recommended_action": "continue_monitoring|alert_guardians|emergency_dispatch|immediate_intervention",
          "analysis_summary": "brief explanation"
        }
      `;

      const response = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [
          { role: 'system', content: 'You are an expert AI safety analyst specializing in emergency detection.' },
          { role: 'user', content: prompt }
        ],
        temperature: 0.1,
        max_tokens: 500
      });

      const analysis = JSON.parse(response.choices[0].message.content);
      
      // Log analysis for monitoring
      logger.info('Audio threat analysis completed:', {
        threat_detected: analysis.threat_detected,
        threat_level: analysis.threat_level,
        confidence: analysis.confidence
      });

      return analysis;

    } catch (error) {
      logger.error('Audio threat analysis failed:', error);
      // Default to high caution if analysis fails
      return {
        threat_detected: true,
        threat_level: 'medium',
        confidence: 0.5,
        recommended_action: 'alert_guardians',
        analysis_summary: 'Analysis failed - defaulting to caution',
        error: error.message
      };
    }
  }

  // Analyze video/image data for visual threats
  async analyzeVisualThreat(imageData, context) {
    try {
      logger.info('Analyzing visual data for threat detection...');

      // OpenAI Vision API analysis
      const response = await this.openai.chat.completions.create({
        model: "gpt-4-vision-preview",
        messages: [
          {
            role: "user",
            content: [
              {
                type: "text",
                text: `Analyze this image for signs of danger or emergency situations. Context: ${JSON.stringify(context)}
                
                Look for:
                1. Signs of physical altercation or violence
                2. Weapons or threatening objects
                3. Distressed facial expressions or body language
                4. Unsafe environments or hazardous conditions
                5. Medical emergencies or accidents
                
                Respond with JSON format:
                {
                  "threat_detected": boolean,
                  "threat_level": "low|medium|high|critical",
                  "threat_types": ["violence", "weapon", "accident", "medical", "environmental"],
                  "confidence": 0.0-1.0,
                  "visual_indicators": ["description of what you see"],
                  "recommended_action": "continue_monitoring|alert_guardians|emergency_dispatch",
                  "analysis_summary": "brief explanation"
                }`
              },
              {
                type: "image_url",
                image_url: {
                  url: imageData.url || `data:image/jpeg;base64,${imageData.base64}`
                }
              }
            ]
          }
        ],
        max_tokens: 400,
        temperature: 0.1
      });

      const analysis = JSON.parse(response.choices[0].message.content);
      
      logger.info('Visual threat analysis completed:', {
        threat_detected: analysis.threat_detected,
        threat_level: analysis.threat_level,
        confidence: analysis.confidence
      });

      return analysis;

    } catch (error) {
      logger.error('Visual threat analysis failed:', error);
      // Default to medium caution
      return {
        threat_detected: true,
        threat_level: 'medium',
        confidence: 0.6,
        recommended_action: 'alert_guardians',
        analysis_summary: 'Visual analysis failed - defaulting to caution',
        error: error.message
      };
    }
  }

  // Process combined analysis and determine action
  async processRecordingAnalysis(sessionId) {
    try {
      const session = await this.getRecordingSession(sessionId);
      if (!session) {
        throw new Error('Recording session not found');
      }

      logger.info(`Processing recording analysis for session ${sessionId}`);

      // Simulate getting audio and video analysis results
      // In production, these would be real recordings from the mobile app
      const audioAnalysis = await this.analyzeAudioThreat(
        { transcript: "Help me, someone is following me" }, 
        session.context
      );

      const visualAnalysis = await this.analyzeVisualThreat(
        { url: "simulated_image_data" }, 
        session.context
      );

      // Combine analyses
      const combinedAnalysis = this.combineAnalyses(audioAnalysis, visualAnalysis);

      // Update session with results
      session.analysis_results = combinedAnalysis;
      session.analysis_completed = new Date();
      session.status = 'analyzed';

      await this.updateRecordingSession(session);

      // Take action based on analysis
      if (combinedAnalysis.threat_detected && 
          combinedAnalysis.confidence > this.verificationThresholds.audio_threat) {
        
        return await this.escalateToEmergency(
          session.userId, 
          session.context, 
          'ai_threat_detected',
          combinedAnalysis
        );
      }

      return {
        action: 'continue_monitoring',
        analysis: combinedAnalysis,
        message: 'Recording analyzed - no immediate threat detected'
      };

    } catch (error) {
      logger.error('Recording analysis processing failed:', error);
      // If analysis fails, escalate as safety measure
      const session = await this.getRecordingSession(sessionId);
      if (session) {
        return await this.escalateToEmergency(
          session.userId, 
          session.context, 
          'analysis_failed'
        );
      }
    }
  }

  // Escalate to emergency response
  async escalateToEmergency(userId, context, escalationReason, analysisData = null) {
    try {
      logger.warn(`Escalating to emergency for user ${userId}. Reason: ${escalationReason}`);

      const Emergency = require('../models/Emergency');
      const User = require('../models/User');

      // Create emergency record
      const emergency = new Emergency({
        user: userId,
        location: context.location,
        emergencyType: this.determineEmergencyType(escalationReason, analysisData),
        status: 'active',
        severity: this.determineSeverity(escalationReason, analysisData),
        description: this.generateEmergencyDescription(escalationReason, analysisData),
        escalationReason,
        aiAnalysis: analysisData,
        autoDetected: true,
        context: context
      });

      await emergency.save();

      // Get user and their guardians
      const user = await User.findById(userId).populate('emergencyContacts');
      
      // Notify guardians and emergency services
      await this.notifyEmergencyResponse(emergency, user);

      return {
        action: 'emergency_escalated',
        emergency_id: emergency._id,
        severity: emergency.severity,
        message: 'Emergency services and guardians have been notified',
        escalation_reason: escalationReason
      };

    } catch (error) {
      logger.error('Emergency escalation failed:', error);
      throw new Error('Failed to escalate emergency');
    }
  }

  // Helper methods for movement analysis
  detectSuddenStop(locationData) {
    // Implement sudden stop detection logic
    const recentSpeeds = locationData.speeds?.slice(-5) || [];
    if (recentSpeeds.length < 3) return { detected: false };

    const avgSpeed = recentSpeeds.reduce((a, b) => a + b, 0) / recentSpeeds.length;
    const currentSpeed = recentSpeeds[recentSpeeds.length - 1];

    return {
      detected: avgSpeed > 5 && currentSpeed < 1, // Was moving, now stopped
      confidence: avgSpeed > 10 ? 0.8 : 0.5
    };
  }

  detectDetour(locationData) {
    // Implement detour detection logic
    if (!locationData.expectedRoute) return { detected: false };

    const currentLocation = locationData.currentLocation;
    const expectedLocation = locationData.expectedRoute.currentExpectedLocation;

    if (!currentLocation || !expectedLocation) return { detected: false };

    const distance = this.calculateDistance(currentLocation, expectedLocation);
    
    return {
      detected: distance > 500, // 500m deviation
      confidence: Math.min(distance / 1000, 1.0) // Higher confidence with greater deviation
    };
  }

  detectSpeedAnomaly(locationData) {
    // Implement speed anomaly detection
    const speeds = locationData.speeds || [];
    if (speeds.length < 5) return { detected: false };

    const recent = speeds.slice(-5);
    const average = recent.reduce((a, b) => a + b, 0) / recent.length;
    const current = recent[recent.length - 1];

    // Detect unusually high speed (possible abduction) or erratic speed changes
    const anomaly = current > average * 3 || Math.abs(current - average) > 20;

    return {
      detected: anomaly,
      confidence: anomaly ? 0.7 : 0
    };
  }

  detectLocationAnomaly(locationData) {
    // Implement location-based anomaly detection
    return { detected: false }; // Placeholder
  }

  // Utility methods
  generateSessionId() {
    return Date.now().toString(36) + Math.random().toString(36).substr(2);
  }

  async transcribeAudio(audioData) {
    // Simulate audio transcription
    // In production, would use speech-to-text service
    return "Help me, someone is following me";
  }

  combineAnalyses(audioAnalysis, visualAnalysis) {
    const maxThreatLevel = this.getHigherThreatLevel(
      audioAnalysis.threat_level, 
      visualAnalysis.threat_level
    );

    return {
      threat_detected: audioAnalysis.threat_detected || visualAnalysis.threat_detected,
      threat_level: maxThreatLevel,
      confidence: Math.max(audioAnalysis.confidence, visualAnalysis.confidence),
      combined_indicators: [
        ...(audioAnalysis.key_indicators || []),
        ...(visualAnalysis.visual_indicators || [])
      ],
      audio_analysis: audioAnalysis,
      visual_analysis: visualAnalysis,
      recommended_action: this.getCombinedRecommendedAction(audioAnalysis, visualAnalysis)
    };
  }

  getHigherThreatLevel(level1, level2) {
    const levels = ['low', 'medium', 'high', 'critical'];
    const index1 = levels.indexOf(level1) || 0;
    const index2 = levels.indexOf(level2) || 0;
    return levels[Math.max(index1, index2)];
  }

  getCombinedRecommendedAction(audio, visual) {
    const actions = ['continue_monitoring', 'alert_guardians', 'emergency_dispatch', 'immediate_intervention'];
    const audioIndex = actions.indexOf(audio.recommended_action) || 0;
    const visualIndex = actions.indexOf(visual.recommended_action) || 0;
    return actions[Math.max(audioIndex, visualIndex)];
  }

  determineEmergencyType(reason, analysis) {
    if (analysis?.threat_types?.includes('medical')) return 'medical';
    if (analysis?.threat_types?.includes('violence')) return 'assault';
    if (analysis?.threat_types?.includes('weapon')) return 'armed_threat';
    if (reason.includes('movement')) return 'potential_abduction';
    return 'general_emergency';
  }

  determineSeverity(reason, analysis) {
    if (analysis?.threat_level === 'critical') return 'critical';
    if (analysis?.threat_level === 'high') return 'high';
    if (reason === 'immediate_intervention') return 'high';
    return 'medium';
  }

  generateEmergencyDescription(reason, analysis) {
    let description = `Auto-detected emergency (${reason})`;
    if (analysis?.analysis_summary) {
      description += `: ${analysis.analysis_summary}`;
    }
    return description;
  }

  calculateDistance(point1, point2) {
    // Haversine formula for distance calculation
    const R = 6371e3; // Earth's radius in meters
    const φ1 = point1.latitude * Math.PI/180;
    const φ2 = point2.latitude * Math.PI/180;
    const Δφ = (point2.latitude-point1.latitude) * Math.PI/180;
    const Δλ = (point2.longitude-point1.longitude) * Math.PI/180;

    const a = Math.sin(Δφ/2) * Math.sin(Δφ/2) +
              Math.cos(φ1) * Math.cos(φ2) *
              Math.sin(Δλ/2) * Math.sin(Δλ/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));

    return R * c;
  }

  // Storage methods (implement based on your database choice)
  async storeRecordingSession(session) {
    // Store in database or cache
    logger.info(`Storing recording session: ${session.sessionId}`);
  }

  async getRecordingSession(sessionId) {
    // Retrieve from database or cache
    logger.info(`Retrieving recording session: ${sessionId}`);
    return { sessionId, userId: 'test_user', context: {} }; // Mock data
  }

  async updateRecordingSession(session) {
    // Update in database or cache
    logger.info(`Updating recording session: ${session.sessionId}`);
  }

  async logVerificationResponse(userId, response, context) {
    // Log verification response for analytics
    logger.info(`Verification response logged: ${userId} - ${response}`);
  }

  async notifyEmergencyResponse(emergency, user) {
    // Implement emergency notification logic
    logger.warn(`Emergency response initiated for user ${user._id}`);
  }
}

module.exports = SmartVerificationService;
