const mongoose = require('mongoose');

/**
 * Membership Schema
 * Join collection connecting Users ↔ Tenants with role-based access.
 *
 * Each document represents one user's membership in one tenant.
 * Invitation workflow:  pending → active   (accepted)
 *                       pending → rejected (declined)
 *                       active  → revoked  (removed by admin)
 */
const membershipSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant reference is required'],
    },
    role: {
      type: String,
      enum: ['owner', 'admin', 'member'],
      default: 'member',
    },
    status: {
      type: String,
      enum: ['pending', 'active', 'rejected', 'revoked'],
      default: 'pending',
    },
    invitedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    invitedEmail: {
      type: String,
      lowercase: true,
      trim: true,
    },
    invitedAt: {
      type: Date,
      default: Date.now,
    },
    joinedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes ──────────────────────────────────────────────
// Unique constraint: one membership per user per tenant
membershipSchema.index({ user: 1, tenant: 1 }, { unique: true });
membershipSchema.index({ tenant: 1, status: 1 });
membershipSchema.index({ user: 1, status: 1 });
membershipSchema.index({ invitedEmail: 1, tenant: 1 });

// ── Pre-save: auto-set joinedAt on activation ────────────
membershipSchema.pre('save', function (next) {
  if (this.isModified('status') && this.status === 'active' && !this.joinedAt) {
    this.joinedAt = new Date();
  }
  next();
});

// ── Instance methods ─────────────────────────────────────

/**
 * Check if this membership is currently active
 */
membershipSchema.methods.isActive = function () {
  return this.status === 'active';
};

/**
 * Check if user holds at least the given role level
 * Hierarchy: owner > admin > member
 */
membershipSchema.methods.hasRoleOrAbove = function (requiredRole) {
  const hierarchy = { owner: 3, admin: 2, member: 1 };
  return (hierarchy[this.role] || 0) >= (hierarchy[requiredRole] || 0);
};

// ── Static methods ───────────────────────────────────────

/**
 * Find active membership for a user in a tenant
 */
membershipSchema.statics.findActiveMembership = function (userId, tenantId) {
  return this.findOne({ user: userId, tenant: tenantId, status: 'active' });
};

/**
 * Find all active members of a tenant
 */
membershipSchema.statics.findTenantMembers = function (tenantId) {
  return this.find({ tenant: tenantId, status: 'active' })
    .populate('user', 'name email')
    .sort({ role: 1, joinedAt: 1 });
};

/**
 * Find all tenants a user is an active member of
 */
membershipSchema.statics.findUserTenants = function (userId) {
  return this.find({ user: userId, status: 'active' })
    .populate('tenant', 'name slug status plan')
    .sort({ joinedAt: -1 });
};

/**
 * Find pending invitations for a tenant
 */
membershipSchema.statics.findPendingInvites = function (tenantId) {
  return this.find({ tenant: tenantId, status: 'pending' })
    .populate('invitedBy', 'name email')
    .sort({ invitedAt: -1 });
};

const Membership = mongoose.model('Membership', membershipSchema);

module.exports = Membership;
