const express = require('express');
const router = express.Router();
const { asyncHandler } = require('../utils');
const ApiResponse = require('../utils/ApiResponse');
const membershipService = require('../services/membership.service');
const { requireRole, adminOrAbove } = require('../middleware/role.middleware');

// ──────────────────────────────────────────────────────────
//  POST /api/memberships/invite — Invite a member to a tenant
//  Requires: owner or admin role
// ──────────────────────────────────────────────────────────
router.post(
  '/invite',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const { userId, email, role } = req.body;
    const membership = await membershipService.inviteMember(
      req.tenantId,
      req.user.id,
      { userId, email, role }
    );
    ApiResponse.created(res, membership, 'Invitation sent successfully');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/memberships/:id/accept — Accept an invitation
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id/accept',
  asyncHandler(async (req, res) => {
    const membership = await membershipService.acceptInvitation(
      req.params.id,
      req.user.id
    );
    ApiResponse.ok(res, membership, 'Invitation accepted');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/memberships/:id/reject — Reject an invitation
// ──────────────────────────────────────────────────────────
router.patch(
  '/:id/reject',
  asyncHandler(async (req, res) => {
    const membership = await membershipService.rejectInvitation(
      req.params.id,
      req.user.id
    );
    ApiResponse.ok(res, membership, 'Invitation rejected');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/memberships/members — List active members of the tenant
//  Requires: any active member
// ──────────────────────────────────────────────────────────
router.get(
  '/members',
  requireRole('owner', 'admin', 'member'),
  asyncHandler(async (req, res) => {
    const members = await membershipService.getTenantMembers(req.tenantId);
    ApiResponse.ok(res, members, 'Members retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/memberships/pending — List pending invitations
//  Requires: owner or admin
// ──────────────────────────────────────────────────────────
router.get(
  '/pending',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const invites = await membershipService.getPendingInvites(
      req.tenantId,
      req.user.id
    );
    ApiResponse.ok(res, invites, 'Pending invitations retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  GET /api/memberships/my-tenants — List tenants the user belongs to
// ──────────────────────────────────────────────────────────
router.get(
  '/my-tenants',
  asyncHandler(async (req, res) => {
    const tenants = await membershipService.getUserTenants(req.user.id);
    ApiResponse.ok(res, tenants, 'User tenants retrieved');
  })
);

// ──────────────────────────────────────────────────────────
//  PATCH /api/memberships/:userId/role — Update a member's role
//  Requires: owner or admin
// ──────────────────────────────────────────────────────────
router.patch(
  '/:userId/role',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const membership = await membershipService.updateMemberRole(
      req.tenantId,
      req.user.id,
      req.params.userId,
      req.body.role
    );
    ApiResponse.ok(res, membership, 'Role updated');
  })
);

// ──────────────────────────────────────────────────────────
//  DELETE /api/memberships/:userId — Revoke a member's access
//  Requires: owner or admin
// ──────────────────────────────────────────────────────────
router.delete(
  '/:userId',
  adminOrAbove,
  asyncHandler(async (req, res) => {
    const membership = await membershipService.revokeMembership(
      req.tenantId,
      req.user.id,
      req.params.userId
    );
    ApiResponse.ok(res, membership, 'Member removed');
  })
);

module.exports = router;
