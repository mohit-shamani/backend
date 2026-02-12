const { Server } = require('socket.io');
const logger = require('../utils/logger');

/**
 * Socket.io setup for real-time updates
 * Organizes connections by tenant for data isolation
 */
const initializeSocket = (httpServer) => {
  const io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*',
      methods: ['GET', 'POST'],
      credentials: true,
    },
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  // ── Authentication middleware ──────────────────────────
  io.use((socket, next) => {
    const tenantId = socket.handshake.auth.tenantId || socket.handshake.headers['x-tenant-id'];
    const userId = socket.handshake.auth.userId;

    if (!tenantId) {
      return next(new Error('Tenant ID is required'));
    }

    // Attach to socket for later use
    socket.tenantId = tenantId;
    socket.userId = userId;
    next();
  });

  // ── Connection handler ─────────────────────────────────
  io.on('connection', (socket) => {
    const { tenantId, userId } = socket;

    // Join tenant-specific room for data isolation
    socket.join(`tenant:${tenantId}`);
    logger.info(`Socket connected: ${socket.id} | tenant: ${tenantId} | user: ${userId || 'anonymous'}`);

    // Join user-specific room for targeted notifications
    if (userId) {
      socket.join(`user:${userId}`);
    }

    // ── Board room management ────────────────────────────
    socket.on('join:board', (boardId) => {
      socket.join(`tenant:${tenantId}:board:${boardId}`);
      logger.debug(`Socket ${socket.id} joined board: ${boardId}`);
    });

    socket.on('leave:board', (boardId) => {
      socket.leave(`tenant:${tenantId}:board:${boardId}`);
      logger.debug(`Socket ${socket.id} left board: ${boardId}`);
    });

    // ── Disconnect ───────────────────────────────────────
    socket.on('disconnect', (reason) => {
      logger.info(`Socket disconnected: ${socket.id} | reason: ${reason}`);
    });
  });

  logger.info('✅ Socket.io initialized');
  return io;
};

// ──────────────────────────────────────────────────────────
//  EMIT HELPERS — used by services to push real-time updates
// ──────────────────────────────────────────────────────────

/**
 * Emit an event to all members of a tenant
 */
const emitToTenant = (io, tenantId, event, data) => {
  io.to(`tenant:${tenantId}`).emit(event, data);
};

/**
 * Emit an event to all users viewing a specific board
 */
const emitToBoard = (io, tenantId, boardId, event, data) => {
  io.to(`tenant:${tenantId}:board:${boardId}`).emit(event, data);
};

/**
 * Emit an event to a specific user
 */
const emitToUser = (io, userId, event, data) => {
  io.to(`user:${userId}`).emit(event, data);
};

module.exports = {
  initializeSocket,
  emitToTenant,
  emitToBoard,
  emitToUser,
};
