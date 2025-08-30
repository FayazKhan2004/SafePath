const logger = require('../utils/logger');
const crypto = require('crypto');

class BluetoothMeshService {
  constructor() {
    this.meshNodes = new Map(); // Active mesh network nodes
    this.pendingMessages = new Map(); // Messages waiting for network
    this.encryptionKey = process.env.MESH_ENCRYPTION_KEY || 'default-key-change-in-production';
    this.messageQueue = [];
    this.maxHops = 5; // Maximum number of hops for message propagation
  }

  // Initialize mesh networking capabilities
  async initializeMeshNetwork() {
    try {
      logger.info('🔗 Initializing Bluetooth Mesh Network...');
      
      // Set up mesh node discovery
      this.startNodeDiscovery();
      
      // Initialize message processing
      this.startMessageProcessor();
      
      // Set up periodic cleanup
      this.startCleanupProcessor();
      
      logger.info('✅ Bluetooth Mesh Network initialized');
      return true;
    } catch (error) {
      logger.error('Mesh network initialization failed:', error);
      return false;
    }
  }

  // Create encrypted distress signal for mesh propagation
  async createDistressSignal(userId, location, emergencyType, additionalData = {}) {
    try {
      const signal = {
        id: this.generateMessageId(),
        userId,
        location,
        emergencyType,
        timestamp: new Date().toISOString(),
        priority: this.determinePriority(emergencyType),
        hopsRemaining: this.maxHops,
        additionalData,
        messageType: 'distress_signal',
        expires: new Date(Date.now() + 24 * 60 * 60 * 1000) // 24 hours
      };

      // Encrypt the signal for security
      const encryptedSignal = this.encryptMessage(signal);
      
      // Add to local storage for retransmission
      this.storeOfflineMessage(signal);
      
      logger.warn(`Created distress signal for user ${userId}:`, {
        signal_id: signal.id,
        emergency_type: emergencyType,
        priority: signal.priority
      });

      return {
        success: true,
        signal_id: signal.id,
        encrypted_payload: encryptedSignal,
        propagation_ready: true
      };

    } catch (error) {
      logger.error('Failed to create distress signal:', error);
      throw new Error('Distress signal creation failed');
    }
  }

  // Propagate message through mesh network
  async propagateMessage(encryptedMessage, sourceNode = null) {
    try {
      // Decrypt and validate message
      const message = this.decryptMessage(encryptedMessage);
      
      if (!this.validateMessage(message)) {
        throw new Error('Invalid message format');
      }

      // Check if message has already been processed
      if (this.hasProcessedMessage(message.id)) {
        return { success: true, reason: 'already_processed' };
      }

      // Mark as processed
      this.markMessageProcessed(message.id);

      // Process based on message type
      await this.processIncomingMessage(message, sourceNode);

      // Propagate to other nodes if hops remaining
      if (message.hopsRemaining > 0) {
        const updatedMessage = {
          ...message,
          hopsRemaining: message.hopsRemaining - 1,
          propagationPath: [...(message.propagationPath || []), this.getNodeId()]
        };

        await this.forwardToMeshNodes(updatedMessage, sourceNode);
      }

      return { success: true, processed: true };

    } catch (error) {
      logger.error('Message propagation failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Process incoming mesh messages
  async processIncomingMessage(message, sourceNode) {
    try {
      switch (message.messageType) {
        case 'distress_signal':
          await this.handleDistressSignal(message);
          break;
          
        case 'help_request':
          await this.handleHelpRequest(message);
          break;
          
        case 'location_update':
          await this.handleLocationUpdate(message);
          break;
          
        case 'capability_advertisement':
          await this.handleCapabilityAdvertisement(message);
          break;
          
        default:
          logger.warn(`Unknown message type: ${message.messageType}`);
      }
    } catch (error) {
      logger.error('Message processing failed:', error);
    }
  }

  // Handle distress signals from other devices
  async handleDistressSignal(signal) {
    try {
      logger.warn('Received distress signal via mesh:', {
        signal_id: signal.id,
        user_id: signal.userId,
        emergency_type: signal.emergencyType,
        priority: signal.priority
      });

      // Store signal for forwarding when internet is available
      await this.storeDistressSignal(signal);

      // Check if this device can provide immediate help
      const canHelp = await this.assessHelpCapability(signal);
      
      if (canHelp.capable) {
        await this.offerHelp(signal, canHelp.services);
      }

      // Try to forward to internet if available
      if (await this.hasInternetConnection()) {
        await this.forwardDistressToInternet(signal);
      }

      // Notify local user if appropriate
      await this.notifyLocalUser(signal);

      return true;
    } catch (error) {
      logger.error('Distress signal handling failed:', error);
      return false;
    }
  }

  // Handle help requests with specific needs
  async handleHelpRequest(request) {
    try {
      logger.info('Received help request via mesh:', {
        request_id: request.id,
        help_type: request.helpType,
        urgency: request.urgency
      });

      // Check if this device/user can fulfill the request
      const canFulfill = await this.canFulfillRequest(request);
      
      if (canFulfill) {
        // Send response back through mesh
        const response = await this.createHelpResponse(request);
        await this.sendMeshResponse(response, request.userId);
        
        // Log help offer
        logger.info(`Offered help for request ${request.id}`);
      }

      return true;
    } catch (error) {
      logger.error('Help request handling failed:', error);
      return false;
    }
  }

  // Create help request for specific needs
  async createHelpRequest(userId, helpType, location, urgency = 'medium', details = {}) {
    try {
      const request = {
        id: this.generateMessageId(),
        userId,
        location,
        helpType, // 'medical_kit', 'ride', 'police', 'fire', 'general'
        urgency, // 'low', 'medium', 'high', 'critical'
        details,
        timestamp: new Date().toISOString(),
        messageType: 'help_request',
        hopsRemaining: this.maxHops,
        expires: new Date(Date.now() + 6 * 60 * 60 * 1000) // 6 hours
      };

      const encryptedRequest = this.encryptMessage(request);
      await this.propagateMessage(encryptedRequest);

      logger.info(`Created help request: ${helpType} for user ${userId}`);
      return { success: true, request_id: request.id };

    } catch (error) {
      logger.error('Help request creation failed:', error);
      throw error;
    }
  }

  // Store location updates for offline tracking
  async storeLocationRelay(userId, location, timestamp) {
    try {
      const locationUpdate = {
        id: this.generateMessageId(),
        userId,
        location,
        timestamp,
        messageType: 'location_update',
        hopsRemaining: 3, // Lower hops for location updates
        expires: new Date(Date.now() + 2 * 60 * 60 * 1000) // 2 hours
      };

      // Store locally
      await this.storeOfflineMessage(locationUpdate);

      // Propagate through mesh
      const encrypted = this.encryptMessage(locationUpdate);
      await this.propagateMessage(encrypted);

      return { success: true, stored: true };
    } catch (error) {
      logger.error('Location relay storage failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Advertise device capabilities to mesh network
  async advertiseMeshCapabilities(capabilities) {
    try {
      const advertisement = {
        id: this.generateMessageId(),
        nodeId: this.getNodeId(),
        capabilities, // ['medical', 'transport', 'communication', 'police_contact']
        availability: true,
        location: await this.getCurrentLocation(),
        timestamp: new Date().toISOString(),
        messageType: 'capability_advertisement',
        hopsRemaining: 2, // Limited propagation for capabilities
        expires: new Date(Date.now() + 60 * 60 * 1000) // 1 hour
      };

      const encrypted = this.encryptMessage(advertisement);
      await this.propagateMessage(encrypted);

      logger.info('Advertised mesh capabilities:', capabilities);
      return { success: true };
    } catch (error) {
      logger.error('Capability advertisement failed:', error);
      return { success: false, error: error.message };
    }
  }

  // Forward stored messages when internet returns
  async forwardPendingMessages() {
    try {
      logger.info('Internet connection restored - forwarding pending messages...');
      
      const pendingMessages = await this.getPendingMessages();
      let forwardedCount = 0;

      for (const message of pendingMessages) {
        try {
          if (message.messageType === 'distress_signal') {
            await this.forwardDistressToInternet(message);
            forwardedCount++;
          } else if (message.messageType === 'location_update') {
            await this.forwardLocationUpdate(message);
            forwardedCount++;
          }
          
          // Mark as forwarded
          await this.markMessageForwarded(message.id);
        } catch (error) {
          logger.error(`Failed to forward message ${message.id}:`, error);
        }
      }

      logger.info(`Forwarded ${forwardedCount} pending messages`);
      return { forwarded: forwardedCount };
    } catch (error) {
      logger.error('Pending message forwarding failed:', error);
      return { forwarded: 0, error: error.message };
    }
  }

  // Utility methods for mesh networking

  generateMessageId() {
    return crypto.randomUUID();
  }

  getNodeId() {
    // Generate or retrieve unique node ID for this device
    return crypto.createHash('sha256')
      .update(process.env.NODE_UNIQUE_ID || 'default-node')
      .digest('hex')
      .substring(0, 16);
  }

  encryptMessage(message) {
    try {
      const cipher = crypto.createCipher('aes256', this.encryptionKey);
      let encrypted = cipher.update(JSON.stringify(message), 'utf8', 'hex');
      encrypted += cipher.final('hex');
      return encrypted;
    } catch (error) {
      logger.error('Message encryption failed:', error);
      throw error;
    }
  }

  decryptMessage(encryptedMessage) {
    try {
      const decipher = crypto.createDecipher('aes256', this.encryptionKey);
      let decrypted = decipher.update(encryptedMessage, 'hex', 'utf8');
      decrypted += decipher.final('utf8');
      return JSON.parse(decrypted);
    } catch (error) {
      logger.error('Message decryption failed:', error);
      throw error;
    }
  }

  validateMessage(message) {
    return message &&
           message.id &&
           message.messageType &&
           message.timestamp &&
           message.hopsRemaining !== undefined &&
           message.expires;
  }

  determinePriority(emergencyType) {
    const priorityMap = {
      'medical': 'critical',
      'fire': 'critical',
      'assault': 'high',
      'accident': 'high',
      'harassment': 'medium',
      'general': 'low'
    };
    return priorityMap[emergencyType] || 'medium';
  }

  hasProcessedMessage(messageId) {
    // Check if message was already processed (prevent loops)
    return this.processedMessages?.has(messageId) || false;
  }

  markMessageProcessed(messageId) {
    if (!this.processedMessages) {
      this.processedMessages = new Set();
    }
    this.processedMessages.add(messageId);
    
    // Clean up old processed messages (keep last 1000)
    if (this.processedMessages.size > 1000) {
      const oldEntries = Array.from(this.processedMessages).slice(0, 100);
      oldEntries.forEach(id => this.processedMessages.delete(id));
    }
  }

  async forwardToMeshNodes(message, excludeNode = null) {
    // Forward message to connected mesh nodes
    const activeNodes = Array.from(this.meshNodes.values())
      .filter(node => node.id !== excludeNode && node.active);

    const encrypted = this.encryptMessage(message);
    
    for (const node of activeNodes) {
      try {
        // In a real implementation, this would use actual Bluetooth communication
        await this.sendToNode(node, encrypted);
      } catch (error) {
        logger.error(`Failed to forward to node ${node.id}:`, error);
      }
    }
  }

  async sendToNode(node, encryptedMessage) {
    // Simulate sending to Bluetooth mesh node
    logger.debug(`Sending message to mesh node ${node.id}`);
    // In production, this would use actual Bluetooth mesh protocols
  }

  async assessHelpCapability(signal) {
    // Assess if this device/user can help with the emergency
    const userCapabilities = await this.getUserCapabilities();
    const distance = await this.calculateDistanceToSignal(signal);
    
    const canHelp = distance < 5000 && // Within 5km
                    userCapabilities.length > 0;
    
    return {
      capable: canHelp,
      services: userCapabilities,
      distance: distance,
      estimated_arrival: distance < 1000 ? '5-10 minutes' : '15-30 minutes'
    };
  }

  async canFulfillRequest(request) {
    const capabilities = await this.getUserCapabilities();
    const requestMap = {
      'medical_kit': capabilities.includes('medical'),
      'ride': capabilities.includes('transport'),
      'police': capabilities.includes('police_contact'),
      'general': capabilities.length > 0
    };
    
    return requestMap[request.helpType] || false;
  }

  // Storage and persistence methods
  async storeOfflineMessage(message) {
    // Store message for later forwarding when internet is available
    this.pendingMessages.set(message.id, message);
    logger.debug(`Stored offline message: ${message.id}`);
  }

  async storeDistressSignal(signal) {
    // Store distress signal for forwarding
    await this.storeOfflineMessage(signal);
  }

  async getPendingMessages() {
    return Array.from(this.pendingMessages.values())
      .filter(msg => new Date(msg.expires) > new Date());
  }

  async markMessageForwarded(messageId) {
    this.pendingMessages.delete(messageId);
  }

  // Network and connectivity methods
  async hasInternetConnection() {
    try {
      // Simple connectivity check
      const response = await fetch('https://www.google.com', {
        method: 'HEAD',
        timeout: 5000
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }

  async forwardDistressToInternet(signal) {
    try {
      // Forward to emergency services API
      const Emergency = require('../models/Emergency');
      
      const emergency = new Emergency({
        user: signal.userId,
        location: signal.location,
        emergencyType: signal.emergencyType,
        description: `Mesh-relayed emergency: ${signal.emergencyType}`,
        status: 'active',
        severity: signal.priority === 'critical' ? 'critical' : 'high',
        meshRelayed: true,
        originalSignalId: signal.id,
        receivedVia: 'bluetooth_mesh'
      });

      await emergency.save();
      logger.info(`Forwarded mesh distress signal to internet: ${signal.id}`);
      return true;
    } catch (error) {
      logger.error('Internet forwarding failed:', error);
      return false;
    }
  }

  async forwardLocationUpdate(locationUpdate) {
    // Forward location update to tracking system
    logger.info(`Forwarded location update for user ${locationUpdate.userId}`);
  }

  // Mock methods for demonstration (replace with real implementations)
  async getUserCapabilities() {
    return ['medical', 'transport']; // Mock capabilities
  }

  async getCurrentLocation() {
    return { latitude: 0, longitude: 0 }; // Mock location
  }

  async calculateDistanceToSignal(signal) {
    return 1000; // Mock 1km distance
  }

  async offerHelp(signal, services) {
    logger.info(`Offering help for signal ${signal.id}: ${services.join(', ')}`);
  }

  async createHelpResponse(request) {
    return {
      id: this.generateMessageId(),
      originalRequestId: request.id,
      responderId: this.getNodeId(),
      response: 'help_available',
      capabilities: await this.getUserCapabilities(),
      estimatedArrival: '10 minutes',
      messageType: 'help_response'
    };
  }

  async sendMeshResponse(response, targetUserId) {
    logger.info(`Sending help response to user ${targetUserId}`);
  }

  async notifyLocalUser(signal) {
    logger.info(`Notifying local user about distress signal: ${signal.emergencyType}`);
  }

  // Periodic maintenance methods
  startNodeDiscovery() {
    setInterval(() => {
      this.discoverMeshNodes();
    }, 30000); // Every 30 seconds
  }

  startMessageProcessor() {
    setInterval(() => {
      this.processMessageQueue();
    }, 5000); // Every 5 seconds
  }

  startCleanupProcessor() {
    setInterval(() => {
      this.cleanupExpiredMessages();
    }, 300000); // Every 5 minutes
  }

  discoverMeshNodes() {
    // Simulate Bluetooth mesh node discovery
    logger.debug('Discovering mesh nodes...');
  }

  processMessageQueue() {
    // Process queued messages
    if (this.messageQueue.length > 0) {
      logger.debug(`Processing ${this.messageQueue.length} queued messages`);
    }
  }

  cleanupExpiredMessages() {
    const now = new Date();
    let cleanedCount = 0;
    
    for (const [id, message] of this.pendingMessages.entries()) {
      if (new Date(message.expires) < now) {
        this.pendingMessages.delete(id);
        cleanedCount++;
      }
    }
    
    if (cleanedCount > 0) {
      logger.debug(`Cleaned up ${cleanedCount} expired messages`);
    }
  }
}

module.exports = BluetoothMeshService;
