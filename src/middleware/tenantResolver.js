const { env } = require('../config');
const { ApiError, asyncHandler } = require('../utils');
const { resolveTenant } = require('../services/tenant.services');

/**
 * Tenant Resolver Middleware
 *
 * Extracts tenant identifier from (in priority order):
 *   1. x-tenant-id header
 *   2. Query parameter ?tenantId=
 *   3. Subdomain (production)
 *   4. Authenticated user's tenantId (JWT payload)
 *
 * After extraction the tenant is validated against the DB.
 * The resolved tenant object + tenantId are attached to `req`.
 */
const tenantResolver = asyncHandler(async (req, res, next) => {
  let identifier = null;
  let resolvedFrom = 'default';

  // Priority 1 — x-tenant-id header
  if (req.headers['x-tenant-id']) {
    identifier = req.headers['x-tenant-id'];
    resolvedFrom = 'header';
  }

  // Priority 2 — query param
  if (!identifier && req.query.tenantId) {
    identifier = req.query.tenantId;
    resolvedFrom = 'query';
  }

  // Priority 3 — subdomain
  if (!identifier && req.hostname) {
    const parts = req.hostname.split('.');
    if (parts.length > 1) {
      const subdomain = parts[0];
      if (subdomain !== 'www' && subdomain !== 'api' && subdomain !== 'localhost') {
        identifier = subdomain;
        resolvedFrom = 'subdomain';
      }
    }
  }

  // Priority 4 — JWT user context
  if (!identifier && req.user && req.user.tenantId) {
    identifier = req.user.tenantId;
    resolvedFrom = 'jwt';
  }

  // ── Resolve against DB ─────────────────────────────────
  if (identifier) {
    const tenant = await resolveTenant(identifier);

    if (tenant) {
      req.tenantId = tenant._id.toString();
      req.tenant = tenant;               // full tenant doc (lean)
      req.tenantContext = { id: req.tenantId, slug: tenant.slug, resolvedFrom };
      return next();
    }
  }

  // No tenant resolved — allow the request through with null context
  // Routes that require a tenant should use the requireTenant middleware
  req.tenantId = null;
  req.tenant = null;
  req.tenantContext = { id: null, slug: null, resolvedFrom: 'none' };

  next();
});

/**
 * Require Tenant Middleware
 * Blocks requests that do not have a valid, active tenant attached.
 * Place AFTER tenantResolver on routes that MUST be tenant-scoped.
 */
const requireTenant = (req, res, next) => {
  if (!req.tenantId || !req.tenant) {
    throw ApiError.badRequest(
      'A valid x-tenant-id header is required for this resource'
    );
  }
  next();
};

module.exports = {
  tenantResolver,
  requireTenant,
};
