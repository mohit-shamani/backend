const mongoose = require('mongoose');

/**
 * Tenant (Organization) Schema
 * Core multi-tenant entity — every tenant-scoped resource references this.
 */
const tenantSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Tenant name is required'],
      trim: true,
      maxlength: [100, 'Tenant name cannot exceed 100 characters'],
    },
    slug: {
      type: String,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    domain: {
      type: String,
      unique: true,
      sparse: true, // Allows multiple null values
      lowercase: true,
      trim: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Tenant owner is required'],
    },
    members: [
      {
        user: {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
          required: true,
        },
        role: {
          type: String,
          enum: ['owner', 'admin', 'member', 'viewer'],
          default: 'member',
        },
        joinedAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    status: {
      type: String,
      enum: ['active', 'inactive', 'suspended', 'pending'],
      default: 'active',
    },
    plan: {
      type: String,
      enum: ['free', 'starter', 'professional', 'enterprise'],
      default: 'free',
    },
    settings: {
      timezone: { type: String, default: 'UTC' },
      locale: { type: String, default: 'en' },
      theme: { type: String, default: 'light' },
      features: {
        type: Map,
        of: Boolean,
        default: new Map(),
      },
    },
    metadata: {
      industry: String,
      size: {
        type: String,
        enum: ['1-10', '11-50', '51-200', '201-500', '500+'],
      },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ── Indexes ──────────────────────────────────────────────
tenantSchema.index({ owner: 1 });
tenantSchema.index({ status: 1, plan: 1 });
tenantSchema.index({ 'members.user': 1 });
tenantSchema.index({ createdAt: -1 });

// ── Pre-save: auto-generate slug ─────────────────────────
tenantSchema.pre('save', function (next) {
  if (this.isModified('name') || !this.slug) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }
  next();
});

// ── Instance methods ─────────────────────────────────────
tenantSchema.methods.isActive = function () {
  return this.status === 'active';
};

tenantSchema.methods.hasFeature = function (featureName) {
  return this.settings.features.get(featureName) === true;
};

tenantSchema.methods.isMember = function (userId) {
  return this.members.some(
    (m) => m.user.toString() === userId.toString()
  );
};

tenantSchema.methods.getMemberRole = function (userId) {
  const member = this.members.find(
    (m) => m.user.toString() === userId.toString()
  );
  return member ? member.role : null;
};

// ── Static methods ───────────────────────────────────────
tenantSchema.statics.findBySlug = function (slug) {
  return this.findOne({ slug: slug.toLowerCase() });
};

tenantSchema.statics.findActive = function () {
  return this.find({ status: 'active' });
};

tenantSchema.statics.findByOwner = function (userId) {
  return this.find({ owner: userId });
};

tenantSchema.statics.findByMember = function (userId) {
  return this.find({ 'members.user': userId });
};

const Tenant = mongoose.model('Tenant', tenantSchema);

module.exports = Tenant;
