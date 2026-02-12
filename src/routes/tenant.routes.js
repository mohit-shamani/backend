const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../utils');
const ApiResponse = require('../utils/ApiResponse');
const tenantService = require('../services/tenant.services');

// ──────────────────────────────────────────────────────────
//  POST /api/tenants — Create a new tenant
// ──────────────────────────────────────────────────────────
router.post(
  '/',
  asyncHandler(async (req, res) => {
    const tenant = await tenantService.createTenant(req.user.id, req.body);
    ApiResponse.created(res, tenant, 'Tenant created successfully');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tenants — List tenants for the authenticated user
// ──────────────────────────────────────────────────────────
router.get(
  '/',
  asyncHandler(async (req, res) => {
    const tenants = await tenantService.getUserTenants(req.user.id);
    ApiResponse.ok(res, tenants, 'Tenants retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/tenants/:id — Get tenant details
// ──────────────────────────────────────────────────────────
router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const tenant = await tenantService.getTenantById(req.params.id);
    ApiResponse.ok(res, tenant);
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/tenants/:id — Update tenant
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id',
  asyncHandler(async (req, res) => {
    const tenant = await tenantService.updateTenant(
      req.params.id,
      req.user.id,
      req.body
    );
    ApiResponse.ok(res, tenant, 'Tenant updated');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/tenants/:id — Soft-delete (suspend) tenant
// ──────────────────────────────────────────────────────────
router.delete(
  '/:id',
  asyncHandler(async (req, res) => {
    const tenant = await tenantService.deleteTenant(req.params.id, req.user.id);
    ApiResponse.ok(res, tenant, 'Tenant suspended');
  })
);

// ──────────────────────────────────────────────────────────
//  POST /api/tenants/:id/members — Add a member
// ──────────────────────────────────────────────────────────
router.post(
  '/:id/members',
  asyncHandler(async (req, res) => {
    const { userId, role } = req.body;
    const tenant = await tenantService.addMember(
      req.params.id,
      req.user.id,
      userId,
      role
    );
    ApiResponse.ok(res, tenant, 'Member added');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/tenants/:id/members/:userId — Remove a member
// ──────────────────────────────────────────────────────────
router.delete(
  '/:id/members/:userId',
  asyncHandler(async (req, res) => {
    const tenant = await tenantService.removeMember(
      req.params.id,
      req.user.id,
      req.params.userId
    );
    ApiResponse.ok(res, tenant, 'Member removed');
  })
);

module.exports = router;