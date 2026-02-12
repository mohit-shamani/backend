const logger = require('../utils/logger');
const { env } = require('../config');
const ApiError = require('../utils/ApiError');

/**
 * Enhanced global error handling middleware
 * Integrates with Winston for structured logging
 */
const errorMiddleware = (err, req, res, next) => {
  let error = err;

  // ── Mongoose validation errors ─────────────────────────
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    error = ApiError.badRequest(message);
  }

  // ── Mongoose duplicate key error ───────────────────────
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = ApiError.conflict(`Duplicate value for field: ${field}`);
  }

  // ── Mongoose cast error (invalid ObjectId) ─────────────
  if (err.name === 'CastError') {
    error = ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  // ── JWT errors ─────────────────────────────────────────
  if (err.name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid token');
  }
  if (err.name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Token expired');
  }

  // ── Joi validation errors ──────────────────────────────
  if (err.isJoi) {
    const message = err.details.map((d) => d.message).join('; ');
    error = ApiError.badRequest(message);
  }

  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';
  const isOperational = error.isOperational || false;

  // ── Structured logging ─────────────────────────────────
  const logPayload = {
    method: req.method,
    url: req.originalUrl,
    statusCode,
    tenantId: req.tenantId || 'none',
    userId: req.user?.id || 'anonymous',
    ip: req.ip,
    userAgent: req.get('user-agent'),
  };

  if (statusCode >= 500) {
    logger.error(err.message, { ...logPayload, stack: err.stack });
  } else if (statusCode >= 400) {
    logger.warn(message, logPayload);
  }

  res.status(statusCode).json({
    success: false,
    message: env.isProduction && !isOperational ? 'Internal Server Error' : message,
    ...(env.isDevelopment && { stack: err.stack }),
  });
};

/**
 * 404 Not Found handler for unmatched routes
 */
const notFoundMiddleware = (req, res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

module.exports = {
  errorMiddleware,
  notFoundMiddleware,
};
