const Membership = require('../models/Membership');
const { Tenant } = require('../models');
const ApiError = require('../utils/ApiError');

// ── Role hierarchy (higher number = more power) ──────────
const ROLE_HIERARCHY = { owner: 3, admin: 2, member: 1 };

// ─────────────────────────────────────────────────────────
//  INVITE A MEMBER
// ─────────────────────────────────────────────────────────
/**
 * Create an invitation (pending membership) for a user.
 * Only owner or admin of the tenant may invite.
 *
 * @param {String} tenantId   - Target tenant
 * @param {String} inviterId  - User performing the invite
 * @param {Object} data       - { userId, email, role }
 *   • Provide userId if the user already exists in the system
 *   • Provide email  if inviting by email (pre-registration)
 */
exports.inviteMember = async (tenantId, inviterId, { userId, email, role = 'member' }) => {
  // 1. Validate inputs
  if (!userId && !email) {
    throw ApiError.badRequest('Either userId or email is required to invite');
  }

  // 2. Verify tenant exists & is active
  const tenant = await Tenant.findById(tenantId);
  if (!tenant || tenant.status !== 'active') {
    throw ApiError.notFound('Tenant not found or inactive');
  }

  // 3. Verify inviter is owner or admin
  const inviterMembership = await Membership.findActiveMembership(inviterId, tenantId);
  if (!inviterMembership || !inviterMembership.hasRoleOrAbove('admin')) {
    throw ApiError.forbidden('Only owner or admin can invite members');
  }

  // 4. Prevent inviting someone with a higher role than your own
  if ((ROLE_HIERARCHY[role] || 0) >= (ROLE_HIERARCHY[inviterMembership.role] || 0)) {
    throw ApiError.forbidden('Cannot assign a role equal to or above your own');
  }

  // 5. Check for existing membership / pending invite
  if (userId) {
    const existing = await Membership.findOne({ user: userId, tenant: tenantId });
    if (existing) {
      if (existing.status === 'active') throw ApiError.conflict('User is already a member');
      if (existing.status === 'pending') throw ApiError.conflict('Invitation already pending');
      // If revoked or rejected, allow re-invite by resetting
      existing.status = 'pending';
      existing.role = role;
      existing.invitedBy = inviterId;
      existing.invitedAt = new Date();
      existing.joinedAt = undefined;
      await existing.save();
      return existing;
    }
  }

  // 6. Create a new pending membership
  const membership = await Membership.create({
    user: userId || undefined,
    tenant: tenantId,
    role,
    status: 'pending',
    invitedBy: inviterId,
    invitedEmail: email || undefined,
    invitedAt: new Date(),
  });

  return membership;
};

// ─────────────────────────────────────────────────────────
//  ACCEPT / REJECT AN INVITATION
// ─────────────────────────────────────────────────────────
/**
 * Accept a pending invitation
 */
exports.acceptInvitation = async (membershipId, userId) => {
  const membership = await Membership.findById(membershipId);
  if (!membership) throw ApiError.notFound('Invitation not found');

  if (membership.user && membership.user.toString() !== userId.toString()) {
    throw ApiError.forbidden('This invitation does not belong to you');
  }
  if (membership.status !== 'pending') {
    throw ApiError.badRequest(`Invitation is already ${membership.status}`);
  }

  membership.user = userId; // fill in user if invited by email
  membership.status = 'active';
  await membership.save();

  return membership;
};

/**
 * Reject a pending invitation
 */
exports.rejectInvitation = async (membershipId, userId) => {
  const membership = await Membership.findById(membershipId);
  if (!membership) throw ApiError.notFound('Invitation not found');

  if (membership.user && membership.user.toString() !== userId.toString()) {
    throw ApiError.forbidden('This invitation does not belong to you');
  }
  if (membership.status !== 'pending') {
    throw ApiError.badRequest(`Invitation is already ${membership.status}`);
  }

  membership.status = 'rejected';
  await membership.save();

  return membership;
};

// ─────────────────────────────────────────────────────────
//  REVOKE / REMOVE A MEMBER
// ─────────────────────────────────────────────────────────
/**
 * Revoke a membership (remove a member). Owner or admin only.
 * Owner cannot be removed.
 */
exports.revokeMembership = async (tenantId, requesterId, targetUserId) => {
  // Requester must be owner or admin
  const requesterMembership = await Membership.findActiveMembership(requesterId, tenantId);
  if (!requesterMembership || !requesterMembership.hasRoleOrAbove('admin')) {
    throw ApiError.forbidden('Only owner or admin can remove members');
  }

  const targetMembership = await Membership.findActiveMembership(targetUserId, tenantId);
  if (!targetMembership) throw ApiError.notFound('Membership not found');

  // Cannot remove someone with equal or higher role
  if ((ROLE_HIERARCHY[targetMembership.role] || 0) >= (ROLE_HIERARCHY[requesterMembership.role] || 0)) {
    throw ApiError.forbidden('Cannot remove a member with equal or higher role');
  }

  targetMembership.status = 'revoked';
  await targetMembership.save();

  return targetMembership;
};

// ─────────────────────────────────────────────────────────
//  UPDATE MEMBER ROLE
// ─────────────────────────────────────────────────────────
/**
 * Change a member's role. Only someone with a higher role can do this.
 */
exports.updateMemberRole = async (tenantId, requesterId, targetUserId, newRole) => {
  const requesterMembership = await Membership.findActiveMembership(requesterId, tenantId);
  if (!requesterMembership || !requesterMembership.hasRoleOrAbove('admin')) {
    throw ApiError.forbidden('Only owner or admin can change roles');
  }

  if ((ROLE_HIERARCHY[newRole] || 0) >= (ROLE_HIERARCHY[requesterMembership.role] || 0)) {
    throw ApiError.forbidden('Cannot assign a role equal to or above your own');
  }

  const targetMembership = await Membership.findActiveMembership(targetUserId, tenantId);
  if (!targetMembership) throw ApiError.notFound('Membership not found');

  if (targetMembership.role === 'owner') {
    throw ApiError.forbidden('Cannot change the owner\'s role');
  }

  targetMembership.role = newRole;
  await targetMembership.save();

  return targetMembership;
};

// ─────────────────────────────────────────────────────────
//  QUERY HELPERS
// ─────────────────────────────────────────────────────────
/**
 * List all active members of a tenant
 */
exports.getTenantMembers = async (tenantId) => {
  return Membership.findTenantMembers(tenantId);
};

/**
 * List all tenants a user belongs to
 */
exports.getUserTenants = async (userId) => {
  return Membership.findUserTenants(userId);
};

/**
 * List pending invitations for a tenant
 */
exports.getPendingInvites = async (tenantId, requesterId) => {
  const requesterMembership = await Membership.findActiveMembership(requesterId, tenantId);
  if (!requesterMembership || !requesterMembership.hasRoleOrAbove('admin')) {
    throw ApiError.forbidden('Only owner or admin can view pending invitations');
  }
  return Membership.findPendingInvites(tenantId);
};

/**
 * Get a user's role in a specific tenant (used by RBAC middleware)
 */
exports.getUserRole = async (userId, tenantId) => {
  const membership = await Membership.findActiveMembership(userId, tenantId);
  return membership ? membership.role : null;
};
