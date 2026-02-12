const mongoose = require('mongoose');

/**
 * List Schema
 * A column/lane within a Board (e.g. "To Do", "In Progress", "Done").
 * Strictly tenant-isolated — every query MUST filter by tenant.
 */
const listSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'List name is required'],
      trim: true,
      maxlength: [100, 'List name cannot exceed 100 characters'],
    },
    board: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Board',
      required: [true, 'Board reference is required'],
    },
    tenant: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Tenant',
      required: [true, 'Tenant reference is required'],
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
    order: {
      type: Number,
      default: 0,
    },
    color: {
      type: String,
      default: '#6B7280',
      trim: true,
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

// ── Indexes for tenant-isolated queries ──────────────────
listSchema.index({ tenant: 1, board: 1, order: 1 });
listSchema.index({ tenant: 1, board: 1, name: 1 }, { unique: true });
listSchema.index({ tenant: 1, status: 1 });

const List = mongoose.model('List', listSchema);

module.exports = List;