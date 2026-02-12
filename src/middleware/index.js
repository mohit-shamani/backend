const { errorHandler, notFoundHandler } = require('./errorHandler');
const { errorMiddleware, notFoundMiddleware } = require('./error.middleware');
const { tenantResolver, requireTenant } = require('./tenantResolver');
const { requireRole, ownerOnly, adminOrAbove, memberOrAbove } = require('./role.middleware');
const { globalLimiter, authLimiter, writeLimiter } = require('./rateLimit.middleware');

module.exports = {
  // Legacy error handlers (kept for backward compat)
  errorHandler,
  notFoundHandler,
  // Enhanced error handlers
  errorMiddleware,
  notFoundMiddleware,
  // Tenant
  tenantResolver,
  requireTenant,
  // RBAC
  requireRole,
  ownerOnly,
  adminOrAbove,
  memberOrAbove,
  // Rate limiting
  globalLimiter,
  authLimiter,
  writeLimiter,
};
