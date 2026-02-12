const rateLimit = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

/**
 * Global API rate limiter
 * Default: 100 requests per 15 minutes per IP
 */
const globalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS, 10) || 15 * 60 * 1000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS, 10) || 100,
  message: {
    success: false,
    message: 'Too many requests, please try again later.',
  },
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false,  // Disable `X-RateLimit-*` headers
  keyGenerator: (req) => {
    // Rate limit per IP + tenant for better isolation
    return req.tenantId ? `${req.ip}:${req.tenantId}` : req.ip;
  },
});

/**
 * Strict rate limiter for auth endpoints
 * 10 requests per 15 minutes per IP
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many authentication attempts, please try again after 15 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter for write operations
 * 30 requests per minute per IP+tenant
 */
const writeLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: {
    success: false,
    message: 'Too many write operations, please slow down.',
  },
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => {
    return req.tenantId ? `${req.ip}:${req.tenantId}:write` : `${req.ip}:write`;
  },
});

module.exports = {
  globalLimiter,
  authLimiter,
  writeLimiter,
};
