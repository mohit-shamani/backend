const { env } = require('../config');
const ApiError = require('../utils/ApiError');

/**
 * Global error handling middleware
 * Handles both operational and programming errors
 */
const errorHandler = (err, req, res, next) => {
  let error = err;

  // Handle mongoose validation errors
  if (err.name === 'ValidationError') {
    const message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
    error = ApiError.badRequest(message);
  }

  // Handle mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue)[0];
    error = ApiError.conflict(`Duplicate value for field: ${field}`);
  }

  // Handle mongoose cast error (invalid ObjectId)
  if (err.name === 'CastError') {
    error = ApiError.badRequest(`Invalid ${err.path}: ${err.value}`);
  }

  // Handle JWT errors
  if (err.name === 'JsonWebTokenError') {
    error = ApiError.unauthorized('Invalid token');
  }

  if (err.name === 'TokenExpiredError') {
    error = ApiError.unauthorized('Token expired');
  }

  // Default to 500 if not an operational error
  const statusCode = error.statusCode || 500;
  const message = error.message || 'Internal Server Error';
  const isOperational = error.isOperational || false;

  // Log error in development
  if (env.isDevelopment) {
    console.error('❌ Error:', {
      message: err.message,
      stack: err.stack,
      statusCode,
      isOperational,
    });
  }

  // Log all errors in production (but don't expose details)
  if (env.isProduction && !isOperational) {
    console.error('❌ CRITICAL ERROR:', err);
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
const notFoundHandler = (req, res, next) => {
  next(ApiError.notFound(`Route not found: ${req.method} ${req.originalUrl}`));
};

module.exports = {
  errorHandler,
  notFoundHandler,
};
