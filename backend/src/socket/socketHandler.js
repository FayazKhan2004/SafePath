const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Emergency = require('../models/Emergency');
const logger = require('../utils/logger');

const socketHandler = (io) => {
  // Middleware to authenticate socket connections
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];
      
      if (!token) {
        return next(new Error('No token provided'));
      }

      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);

      if (!user || !user.isActive) {
        return next(new Error('User not found or inactive'));
      }

      socket.userId = user._id.toString();
      socket.user = user;
      next();
    } catch (error) {
      logger.error('Socket authentication error:', error);
      next(new Error('Authentication failed'));
    }
  });

  io.on('connection', (socket) => {
    logger.info(`User connected via socket: ${socket.user.email} (${socket.id})`);

    // Join user to their personal room
    socket.join(`user_${socket.userId}`);

    // Join user to location-based rooms (for nearby alerts)
    if (socket.user.location && socket.user.location.coordinates) {
      const [lng, lat] = socket.user.location.coordinates;
      const locationRoom = `loc_${Math.round(lat * 100)}_${Math.round(lng * 100)}`; // Approximate grid
      socket.join(locationRoom);
    }

    // Handle location updates
    socket.on('update_location', async (data) => {
      try {
        const { latitude, longitude, address } = data;

        if (!latitude || !longitude) {
          socket.emit('error', { message: 'Invalid location data' });
          return;
        }

        // Update user location in database
        await socket.user.updateLocation(longitude, latitude, address);

        // Leave old location room and join new one
        const newLocationRoom = `loc_${Math.round(latitude * 100)}_${Math.round(longitude * 100)}`;
        socket.rooms.forEach(room => {
          if (room.startsWith('loc_')) {
            socket.leave(room);
          }
        });
        socket.join(newLocationRoom);

        // Broadcast location update to guardians
        socket.user.emergencyContacts.forEach(contact => {
          if (contact.userId) {
            io.to(`user_${contact.userId}`).emit('guardian_location_update', {
              userId: socket.userId,
              userName: socket.user.name,
              location: { latitude, longitude, address },
              timestamp: new Date()
            });
          }
        });

        socket.emit('location_updated', { 
          success: true, 
          location: { latitude, longitude, address } 
        });

      } catch (error) {
        logger.error('Error updating location via socket:', error);
        socket.emit('error', { message: 'Failed to update location' });
      }
    });

    // Handle emergency alert creation
    socket.on('create_emergency', async (data) => {
      try {
        const { type, latitude, longitude, severity, description, address } = data;

        const emergency = await Emergency.create({
          user: socket.userId,
          type,
          severity: severity || 'medium',
          location: {
            coordinates: [longitude, latitude],
            address
          },
          description
        });

        await emergency.populate('user', 'name phone emergencyContacts medicalInfo');

        // Notify emergency contacts
        emergency.user.emergencyContacts.forEach(contact => {
          if (contact.userId) {
            io.to(`user_${contact.userId}`).emit('emergency_alert', {
              emergencyId: emergency._id,
              user: {
                name: emergency.user.name,
                phone: emergency.user.phone
              },
              type,
              location: { latitude, longitude, address },
              severity,
              timestamp: emergency.createdAt
            });
          }
        });

        // Notify nearby responders
        const locationRoom = `loc_${Math.round(latitude * 100)}_${Math.round(longitude * 100)}`;
        socket.to(locationRoom).emit('nearby_emergency', {
          emergencyId: emergency._id,
          type,
          location: { latitude, longitude, address },
          severity,
          distance: 'nearby'
        });

        socket.emit('emergency_created', { 
          success: true, 
          emergencyId: emergency._id 
        });

        logger.info(`Emergency created via socket by user ${socket.user.email}: ${emergency._id}`);

      } catch (error) {
        logger.error('Error creating emergency via socket:', error);
        socket.emit('error', { message: 'Failed to create emergency' });
      }
    });

    // Handle safety check responses
    socket.on('safety_check_response', async (data) => {
      try {
        const { routeId, isSafe, message } = data;

        if (!isSafe) {
          // User indicated they're not safe - escalate
          socket.emit('emergency_escalation', {
            message: 'Since you indicated you\'re not safe, we\'re escalating this to emergency mode.',
            routeId,
            timestamp: new Date()
          });

          // Notify guardians immediately
          socket.user.emergencyContacts.forEach(contact => {
            if (contact.userId) {
              io.to(`user_${contact.userId}`).emit('safety_concern', {
                userId: socket.userId,
                userName: socket.user.name,
                message: message || 'User indicated they are not safe during safety check',
                location: socket.user.location,
                routeId,
                timestamp: new Date()
              });
            }
          });

          logger.info(`Safety check failed for user ${socket.user.email}, escalating`);
        } else {
          // User is safe
          socket.emit('safety_confirmed', {
            message: 'Thank you for confirming your safety',
            timestamp: new Date()
          });

          logger.info(`Safety check confirmed for user ${socket.user.email}`);
        }

      } catch (error) {
        logger.error('Error handling safety check response:', error);
        socket.emit('error', { message: 'Failed to process safety check response' });
      }
    });

    // Handle responder status updates
    socket.on('responder_status_update', async (data) => {
      try {
        const { emergencyId, status, estimatedArrival } = data;

        if (socket.user.role !== 'responder' && socket.user.role !== 'admin') {
          socket.emit('error', { message: 'Not authorized' });
          return;
        }

        const emergency = await Emergency.findById(emergencyId);
        if (!emergency) {
          socket.emit('error', { message: 'Emergency not found' });
          return;
        }

        // Update responder status
        const responder = emergency.responders.find(r => r.user.toString() === socket.userId);
        if (responder) {
          responder.status = status;
          if (estimatedArrival) responder.estimatedArrival = estimatedArrival;
          
          // Add to timeline
          emergency.timeline.push({
            event: `Responder Status: ${status}`,
            details: { responder: socket.user.name, estimatedArrival }
          });

          await emergency.save();

          // Notify emergency user and guardians
          io.to(`user_${emergency.user}`).emit('responder_update', {
            emergencyId,
            responder: {
              name: socket.user.name,
              status,
              estimatedArrival
            },
            timestamp: new Date()
          });

          socket.emit('status_updated', { success: true, status });

          logger.info(`Responder status updated: ${socket.user.email} -> ${status} for emergency ${emergencyId}`);
        }

      } catch (error) {
        logger.error('Error updating responder status:', error);
        socket.emit('error', { message: 'Failed to update status' });
      }
    });

    // Handle joining emergency room (for responders/guardians)
    socket.on('join_emergency_room', async (data) => {
      try {
        const { emergencyId } = data;

        const emergency = await Emergency.findById(emergencyId);
        if (!emergency) {
          socket.emit('error', { message: 'Emergency not found' });
          return;
        }

        // Check if user has access to this emergency
        const hasAccess = emergency.user.toString() === socket.userId ||
                         emergency.guardians.some(g => g.user.toString() === socket.userId) ||
                         emergency.responders.some(r => r.user.toString() === socket.userId) ||
                         socket.user.role === 'admin';

        if (!hasAccess) {
          socket.emit('error', { message: 'Not authorized to join this emergency room' });
          return;
        }

        socket.join(`emergency_${emergencyId}`);
        socket.emit('emergency_room_joined', { emergencyId });

        // Notify others in the room
        socket.to(`emergency_${emergencyId}`).emit('user_joined_emergency', {
          user: {
            name: socket.user.name,
            role: socket.user.role
          },
          timestamp: new Date()
        });

        logger.info(`User ${socket.user.email} joined emergency room: ${emergencyId}`);

      } catch (error) {
        logger.error('Error joining emergency room:', error);
        socket.emit('error', { message: 'Failed to join emergency room' });
      }
    });

    // Handle emergency communication
    socket.on('emergency_message', async (data) => {
      try {
        const { emergencyId, message, messageType = 'text' } = data;

        // Broadcast message to everyone in the emergency room
        io.to(`emergency_${emergencyId}`).emit('emergency_message', {
          from: {
            name: socket.user.name,
            role: socket.user.role,
            userId: socket.userId
          },
          message,
          messageType,
          timestamp: new Date()
        });

        logger.info(`Emergency message sent by ${socket.user.email} in emergency ${emergencyId}`);

      } catch (error) {
        logger.error('Error sending emergency message:', error);
        socket.emit('error', { message: 'Failed to send message' });
      }
    });

    // Handle SOS activation
    socket.on('activate_sos', async (data) => {
      try {
        const { location, message } = data;

        // This is a critical emergency - notify everyone immediately
        const sosAlert = {
          userId: socket.userId,
          userName: socket.user.name,
          userPhone: socket.user.phone,
          location,
          message,
          timestamp: new Date(),
          isCritical: true
        };

        // Notify all emergency contacts
        socket.user.emergencyContacts.forEach(contact => {
          if (contact.userId) {
            io.to(`user_${contact.userId}`).emit('sos_alert', sosAlert);
          }
        });

        // Notify nearby responders
        if (location && location.latitude && location.longitude) {
          const locationRoom = `loc_${Math.round(location.latitude * 100)}_${Math.round(location.longitude * 100)}`;
          socket.to(locationRoom).emit('nearby_sos', sosAlert);
        }

        // Create emergency record
        const emergency = await Emergency.create({
          user: socket.userId,
          type: 'other',
          severity: 'critical',
          location: {
            coordinates: [location?.longitude || 0, location?.latitude || 0],
            address: location?.address
          },
          description: message || 'SOS Alert - User in distress'
        });

        socket.emit('sos_activated', { 
          success: true, 
          emergencyId: emergency._id,
          message: 'SOS activated. Help is being notified.' 
        });

        logger.info(`SOS activated by user ${socket.user.email}: ${emergency._id}`);

      } catch (error) {
        logger.error('Error activating SOS:', error);
        socket.emit('error', { message: 'Failed to activate SOS' });
      }
    });

    // Handle disconnect
    socket.on('disconnect', (reason) => {
      logger.info(`User disconnected: ${socket.user.email} (${socket.id}), reason: ${reason}`);
    });

    // Handle errors
    socket.on('error', (error) => {
      logger.error(`Socket error for user ${socket.user.email}:`, error);
    });
  });

  // Cleanup function to remove inactive sockets periodically
  setInterval(() => {
    io.emit('ping');
  }, 30000); // Send ping every 30 seconds to keep connections alive
};

module.exports = socketHandler;
