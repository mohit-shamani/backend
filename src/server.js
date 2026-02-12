const http = require('http');
const { env, connectDB, closeDB } = require('./config');
const { connectRedis, closeRedis } = require('./config/redis');
const createApp = require('./app');
const { initializeSocket } = require('./sockets');
const logger = require('./utils/logger');

/**
 * Server Entry Point
 * Handles database connection, Redis, Socket.io, and server startup
 */
const startServer = async () => {
  try {
    // Connect to MongoDB
    await connectDB();

    // Connect to Redis (non-blocking — app works without it)
    connectRedis();

    // Create Express app
    const app = createApp();

    // Create HTTP server (needed for Socket.io)
    const server = http.createServer(app);

    // Initialize Socket.io
    const io = initializeSocket(server);

    // Make io accessible from request handlers via app.locals
    app.set('io', io);

    // Start server
    server.listen(env.port, () => {
      logger.info(`
╔══════════════════════════════════════════════════════════════╗
║                                                              ║
║   🚀 Multi-Tenant SaaS API Server                           ║
║                                                              ║
║   Environment: ${env.nodeEnv.padEnd(44)}║
║   Port: ${String(env.port).padEnd(51)}║
║   Health: http://localhost:${env.port}/api/health${' '.repeat(27 - String(env.port).length)}║
║   WebSocket: ws://localhost:${env.port}${' '.repeat(31 - String(env.port).length)}║
║                                                              ║
╚══════════════════════════════════════════════════════════════╝
      `);
    });

    // ====================================
    // GRACEFUL SHUTDOWN
    // ====================================

    const gracefulShutdown = async (signal) => {
      logger.info(`⚠️  Received ${signal}. Starting graceful shutdown...`);

      server.close(async () => {
        logger.info('✅ HTTP server closed');

        try {
          await closeDB();
          await closeRedis();
          logger.info('✅ Graceful shutdown completed');
          process.exit(0);
        } catch (error) {
          logger.error('❌ Error during graceful shutdown:', error);
          process.exit(1);
        }
      });

      // Force shutdown after 30 seconds
      setTimeout(() => {
        logger.error('❌ Forced shutdown after timeout');
        process.exit(1);
      }, 30000);
    };

    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    process.on('uncaughtException', (error) => {
      logger.error('❌ Uncaught Exception:', error);
      gracefulShutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason, promise) => {
      logger.error('❌ Unhandled Rejection:', { reason, promise });
      gracefulShutdown('unhandledRejection');
    });

  } catch (error) {
    logger.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

startServer();
