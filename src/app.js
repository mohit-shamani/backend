const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const { tenantResolver } = require('./middleware');
const { errorMiddleware, notFoundMiddleware } = require('./middleware/error.middleware');
const { globalLimiter } = require('./middleware/rateLimit.middleware');
const logger = require('./utils/logger');

/**
 * Create and configure Express application
 * @returns {Express} Configured Express app
 */
const createApp = () => {
  const app = express();

  // ====================================
  // SECURITY MIDDLEWARE
  // ====================================

  // Helmet — sets secure HTTP headers
  app.use(helmet());

  // CORS configuration
  app.use(cors({
    origin: process.env.CORS_ORIGIN || '*',
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-tenant-id'],
    credentials: true,
  }));

  // Global rate limiter
  app.use(globalLimiter);

  // ====================================
  // BODY PARSING MIDDLEWARE
  // ====================================

  app.use(express.json({ limit: '10mb' }));
  app.use(express.urlencoded({ extended: true, limit: '10mb' }));

  // ====================================
  // REQUEST LOGGING
  // ====================================

  app.use((req, res, next) => {
    const start = Date.now();
    res.on('finish', () => {
      const duration = Date.now() - start;
      const level = res.statusCode >= 400 ? 'warn' : 'http';
      logger.log(level, `${req.method} ${req.originalUrl}`, {
        statusCode: res.statusCode,
        duration: `${duration}ms`,
        ip: req.ip,
        tenantId: req.tenantId || '-',
      });
    });
    next();
  });

  // ====================================
  // CUSTOM MIDDLEWARE
  // ====================================

  // Tenant resolution for multi-tenant support
  app.use(tenantResolver);

  // ====================================
  // ROUTES
  // ====================================

  // API version prefix
  app.use('/api', routes);

  // Root route
  app.get('/', (req, res) => {
    res.json({
      success: true,
      message: 'Multi-Tenant SaaS API',
      version: '1.0.0',
      docs: '/api/health',
    });
  });

  // ====================================
  // ERROR HANDLING
  // ====================================

  // 404 handler — must come after all routes
  app.use(notFoundMiddleware);

  // Global error handler — must be last
  app.use(errorMiddleware);

  return app;
};

module.exports = createApp;
