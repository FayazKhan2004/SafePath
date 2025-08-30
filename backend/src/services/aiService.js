const { OpenAI } = require('openai');
const logger = require('../utils/logger');

class AIService {
  constructor() {
    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  async analyzeEmergencyRecording(audioTranscript, imageDescription, context = {}) {
    try {
      const prompt = `
        You are an AI safety assistant analyzing an emergency situation. 
        
        Audio Transcript: "${audioTranscript || 'No audio available'}"
        Visual Description: "${imageDescription || 'No visual data available'}"
        Context: User location - ${context.location || 'Unknown'}, Time - ${context.time || new Date().toISOString()}
        
        Analyze this emergency situation and provide:
        1. Threat Level (0.0 to 1.0)
        2. Confidence Score (0.0 to 1.0)
        3. Emergency Type (medical, accident, harassment, theft, assault, fire, natural_disaster, other)
        4. Key Indicators (list of concerning phrases/visual elements)
        5. Recommended Actions
        6. Urgency Level (low, medium, high, critical)
        
        Respond in JSON format only.
      `;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1000,
        temperature: 0.3,
      });

      const analysis = JSON.parse(completion.choices[0].message.content);
      
      return {
        threatLevel: analysis.threatLevel || 0.5,
        confidence: analysis.confidence || 0.7,
        emergencyType: analysis.emergencyType || 'other',
        keyIndicators: analysis.keyIndicators || [],
        recommendedActions: analysis.recommendedActions || [],
        urgencyLevel: analysis.urgencyLevel || 'medium',
        rawResponse: completion.choices[0].message.content
      };

    } catch (error) {
      logger.error('Error analyzing emergency recording:', error);
      return this.getFallbackAnalysis(audioTranscript, imageDescription);
    }
  }

  async generateSafetyTips(location, timeOfDay, riskFactors = []) {
    try {
      const prompt = `
        Generate personalized safety tips for someone at:
        Location: ${location}
        Time: ${timeOfDay}
        Risk Factors: ${riskFactors.join(', ') || 'None specified'}
        
        Provide 5-7 practical, actionable safety tips specific to this situation.
        Keep tips concise and relevant.
        
        Respond in JSON format with an array of tips.
      `;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-3.5-turbo',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 500,
        temperature: 0.5,
      });

      const response = JSON.parse(completion.choices[0].message.content);
      return response.tips || response;

    } catch (error) {
      logger.error('Error generating safety tips:', error);
      return this.getFallbackSafetyTips(timeOfDay, riskFactors);
    }
  }

  async validateIncidentReport(reportText, location, context = {}) {
    try {
      const prompt = `
        Analyze this incident report for authenticity and validity:
        
        Report: "${reportText}"
        Location: ${location}
        Context: ${JSON.stringify(context)}
        
        Evaluate:
        1. Credibility Score (0.0 to 1.0)
        2. Potential for being a false report
        3. Red flags or inconsistencies
        4. Missing information
        5. Urgency assessment
        
        Respond in JSON format.
      `;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 600,
        temperature: 0.2,
      });

      return JSON.parse(completion.choices[0].message.content);

    } catch (error) {
      logger.error('Error validating incident report:', error);
      return {
        credibilityScore: 0.5,
        isFalseReport: false,
        redFlags: [],
        missingInformation: [],
        urgencyAssessment: 'medium'
      };
    }
  }

  async generateEmergencyResponse(emergencyType, location, userProfile = {}) {
    try {
      const prompt = `
        Generate an appropriate emergency response plan for:
        Emergency Type: ${emergencyType}
        Location: ${location}
        User Info: ${JSON.stringify(userProfile)}
        
        Provide:
        1. Immediate actions for the user
        2. Information to collect
        3. Who to contact first
        4. What to tell responders
        5. Safety precautions
        
        Keep instructions clear and actionable.
        Respond in JSON format.
      `;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 800,
        temperature: 0.3,
      });

      return JSON.parse(completion.choices[0].message.content);

    } catch (error) {
      logger.error('Error generating emergency response:', error);
      return this.getFallbackEmergencyResponse(emergencyType);
    }
  }

  async optimizeRouteForSafety(routeOptions, userPreferences, currentConditions) {
    try {
      const prompt = `
        You are a safety-focused route optimizer. Analyze these route options:
        
        Routes: ${JSON.stringify(routeOptions)}
        User Preferences: ${JSON.stringify(userPreferences)}
        Current Conditions: ${JSON.stringify(currentConditions)}
        
        Rank the routes by safety and explain your reasoning.
        Consider: crime data, lighting, crowd density, time of day, user's safety history.
        
        Respond with ranked routes and explanations in JSON format.
      `;

      const completion = await this.openai.chat.completions.create({
        model: process.env.OPENAI_MODEL || 'gpt-4',
        messages: [{ role: 'user', content: prompt }],
        max_tokens: 1000,
        temperature: 0.4,
      });

      return JSON.parse(completion.choices[0].message.content);

    } catch (error) {
      logger.error('Error optimizing route for safety:', error);
      return {
        rankedRoutes: routeOptions,
        reasoning: 'AI analysis unavailable, showing default route order'
      };
    }
  }

  // Fallback methods for when AI service is unavailable

  getFallbackAnalysis(audioTranscript, imageDescription) {
    let threatLevel = 0.3;
    let emergencyType = 'other';
    const keyIndicators = [];

    // Simple keyword-based analysis
    const panicKeywords = ['help', 'emergency', 'danger', 'attack', 'scared', 'hurt'];
    const medicalKeywords = ['pain', 'breathing', 'chest', 'heart', 'unconscious'];
    const crimeKeywords = ['robbery', 'theft', 'following', 'harassment', 'suspicious'];

    const text = (audioTranscript || '').toLowerCase();
    
    if (panicKeywords.some(word => text.includes(word))) {
      threatLevel += 0.3;
      keyIndicators.push('panic keywords detected');
    }
    
    if (medicalKeywords.some(word => text.includes(word))) {
      emergencyType = 'medical';
      threatLevel += 0.2;
      keyIndicators.push('medical keywords detected');
    }
    
    if (crimeKeywords.some(word => text.includes(word))) {
      emergencyType = 'harassment';
      threatLevel += 0.4;
      keyIndicators.push('crime-related keywords detected');
    }

    return {
      threatLevel: Math.min(threatLevel, 1.0),
      confidence: 0.6,
      emergencyType,
      keyIndicators,
      recommendedActions: ['Contact emergency contacts', 'Share location', 'Stay in well-lit areas'],
      urgencyLevel: threatLevel > 0.7 ? 'high' : 'medium'
    };
  }

  getFallbackSafetyTips(timeOfDay, riskFactors) {
    const tips = [
      'Stay aware of your surroundings',
      'Keep your phone charged and accessible',
      'Share your location with trusted contacts',
      'Avoid isolated areas when possible',
      'Trust your instincts'
    ];

    if (timeOfDay === 'night' || timeOfDay === 'evening') {
      tips.push('Stick to well-lit areas');
      tips.push('Consider using rideshare services');
    }

    if (riskFactors.includes('poor_lighting')) {
      tips.push('Carry a flashlight or use phone light');
    }

    return tips;
  }

  getFallbackEmergencyResponse(emergencyType) {
    const baseResponse = {
      immediateActions: ['Stay calm', 'Ensure your safety first'],
      informationToCollect: ['Your exact location', 'Nature of emergency'],
      firstContact: 'Emergency services (911)',
      safetyPrecautions: ['Move to a safe location if possible']
    };

    switch (emergencyType) {
      case 'medical':
        baseResponse.immediateActions.push('Do not move if injured');
        baseResponse.informationToCollect.push('Type of injury', 'Medical conditions');
        break;
      case 'harassment':
        baseResponse.immediateActions.push('Move to a public area');
        baseResponse.firstContact = 'Police and emergency contacts';
        break;
      case 'accident':
        baseResponse.immediateActions.push('Check for injuries');
        baseResponse.informationToCollect.push('Number of people involved', 'Extent of damage');
        break;
    }

    return baseResponse;
  }
}

module.exports = new AIService();
