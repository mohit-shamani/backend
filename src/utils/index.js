const ApiError = require('./ApiError');
const ApiResponse = require('./ApiResponse');

/**
 * Wrapper for async route handlers
 * Automatically catches errors and passes to error handler
 * @param {Function} fn - Async route handler
 */
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = {
  ApiError,
  ApiResponse,
  asyncHandler,
};
