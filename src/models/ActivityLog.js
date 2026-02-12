const mongoose = require('mongoose');

/**
 * Activity Log Schema
 * Tracks all user actions within a tenant for audit trail.
 * Strictly tenant-isolated — every query MUST filter by tenant.
 */
const activityLogSchema = new mongoose.Schema(
  {
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant reference is required'],
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required'],
    },
    action: {
      type: String,
      required: [true, 'Action is required'],
      enum: [
        'task.created',
        'task.updated',
        'task.moved',
        'task.assigned',
        'task.completed',
        'task.deleted',
        'list.created',
        'list.updated',
        'list.deleted',
        'board.created',
        'board.updated',
        'board.deleted',
        'member.invited',
        'member.removed',
        'member.role_changed',
      ],
    },
    entityType: {
      type: String,
      required: [true, 'Entity type is required'],
      enum: ['Task', 'List', 'Board', 'Membership'],
    },
    entityId: {
      type: mongoose.Schema.Types.ObjectId,
    },
    meta: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    ipAddress: {
      type: String,
    },
  },
  {
    timestamps: true,
  }
);

// ── Indexes for tenant-isolated queries ──────────────────
activityLogSchema.index({ tenant: 1, createdAt: -1 });
activityLogSchema.index({ tenant: 1, user: 1, createdAt: -1 });
activityLogSchema.index({ tenant: 1, entityType: 1, entityId: 1 });
activityLogSchema.index({ tenant: 1, action: 1 });

// ── Auto-expire old logs after 90 days (optional) ────────
activityLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 90 * 24 * 60 * 60 });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = ActivityLog;