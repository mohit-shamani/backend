const mongoose = require('mongoose');

/**
 * Board Schema
 * A tenant-scoped resource — every board belongs to exactly one tenant.
 * All queries MUST filter by tenant for data isolation.
 */
const boardSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Board name is required'],
      trim: true,
      maxlength: [100, 'Board name cannot exceed 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant reference is required'],
      index: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    status: {
      type: String,
      enum: ['active', 'archived'],
      default: 'active',
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes for tenant-scoped queries ────────────────────
boardSchema.index({ tenant: 1, status: 1 });
boardSchema.index({ tenant: 1, createdAt: -1 });
boardSchema.index({ tenant: 1, name: 1 }, { unique: true }); // unique board name per tenant

const Board = mongoose.model('Board', boardSchema);

module.exports = Board;