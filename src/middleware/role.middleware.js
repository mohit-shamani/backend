const { ApiError } = require('../utils');
const { getUserRole } = require('../services/membership.service');

/**
 * RBAC (Role-Based Access Control) Middleware
 *
 * Checks that the authenticated user holds one of the allowed roles
 * in the current tenant context (req.tenantId).
 *
 * Usage:
 *   router.post('/settings', requireRole('owner', 'admin'), handler);
 *   router.get('/data',      requireRole('member'),          handler);
 *
 * Prerequisites:
 *   • req.user   must be set (auth middleware)
 *   • req.tenantId must be set (tenantResolver middleware)
 */
const requireRole = (...allowedRoles) => {
  return async (req, res, next) => {
    try {
      // 1. Auth check
      if (!req.user || !req.user.id) {
        throw ApiError.unauthorized('Authentication is required');
      }

      // 2. Tenant context check
      if (!req.tenantId) {
        throw ApiError.badRequest('Tenant context is required (provide x-tenant-id header)');
      }

      // 3. Look up the user's role in this tenant via Membership collection
      const userRole = await getUserRole(req.user.id, req.tenantId);

      if (!userRole) {
        throw ApiError.forbidden('You are not a member of this organization');
      }

      // 4. Check if the user's role is in the allowed list
      if (!allowedRoles.includes(userRole)) {
        throw ApiError.forbidden(
          `Access denied. Required role: ${allowedRoles.join(' or ')}. Your role: ${userRole}`
        );
      }

      // 5. Attach role to request for downstream use
      req.userRole = userRole;

      next();
    } catch (error) {
      next(error);
    }
  };
};

/**
 * Convenience pre-built role guards
 */
const ownerOnly = requireRole('owner');
const adminOrAbove = requireRole('owner', 'admin');
const memberOrAbove = requireRole('owner', 'admin', 'member');

module.exports = {
  requireRole,
  ownerOnly,
  adminOrAbove,
  memberOrAbove,
};
