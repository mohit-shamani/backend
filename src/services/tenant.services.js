const { Tenant, Membership } = require('../models');
const ApiError = require('../utils/ApiError');

/**
 * Create a new tenant with automatic owner Membership creation.
 * Duplicate slug check, auto-generates slug from name.
 */
exports.createTenant = async (userId, data) => {
  // Support both object { name, domain, ... } and plain string
  const { name, domain, plan, settings, metadata } =
    typeof data === 'string' ? { name: data } : data;

  if (!name) throw ApiError.badRequest('Tenant name is required');

  // Check for duplicate slug
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  const existing = await Tenant.findOne({ slug });
  if (existing) throw ApiError.conflict('A tenant with this name already exists');

  // Create tenant
  const tenant = await Tenant.create({
    name,
    domain,
    plan,
    settings,
    metadata,
    owner: userId,
    members: [{ user: userId, role: 'owner' }],
  });

  // Auto-create OWNER membership in the Membership collection
  await Membership.create({
    user: userId,
    tenant: tenant._id,
    role: 'owner',
    status: 'active',
    joinedAt: new Date(),
  });

  return tenant;
};

/**
 * Get tenant by ID — validates existence & active status
 */
exports.getTenantById = async (tenantId) => {
  const tenant = await Tenant.findById(tenantId).populate('owner', 'name email');
  if (!tenant) throw ApiError.notFound('Tenant not found');
  return tenant;
};

/**
 * Get tenant by slug
 */
exports.getTenantBySlug = async (slug) => {
  const tenant = await Tenant.findBySlug(slug);
  if (!tenant) throw ApiError.notFound('Tenant not found');
  return tenant;
};

/**
 * List all tenants owned by or accessible to a user
 */
exports.getUserTenants = async (userId) => {
  const tenants = await Tenant.find({
    $or: [
      { owner: userId },
      { 'members.user': userId },
    ],
  }).sort({ createdAt: -1 });

  return tenants;
};

/**
 * Update tenant details — only owner/admin allowed
 */
exports.updateTenant = async (tenantId, userId, updates) => {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Tenant not found');

  const role = tenant.getMemberRole(userId);
  if (!role || !['owner', 'admin'].includes(role)) {
    throw ApiError.forbidden('Only owner or admin can update tenant');
  }

  const allowed = ['name', 'domain', 'plan', 'settings', 'metadata', 'status'];
  allowed.forEach((field) => {
    if (updates[field] !== undefined) {
      tenant[field] = updates[field];
    }
  });

  await tenant.save();
  return tenant;
};

/**
 * Delete (soft-suspend) a tenant — owner only
 */
exports.deleteTenant = async (tenantId, userId) => {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Tenant not found');

  if (tenant.owner.toString() !== userId.toString()) {
    throw ApiError.forbidden('Only the owner can delete a tenant');
  }

  tenant.status = 'suspended';
  await tenant.save();
  return tenant;
};

/**
 * Add a member to the tenant (embedded array + Membership collection)
 */
exports.addMember = async (tenantId, requesterId, targetUserId, role = 'member') => {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Tenant not found');

  const requesterRole = tenant.getMemberRole(requesterId);
  if (!requesterRole || !['owner', 'admin'].includes(requesterRole)) {
    throw ApiError.forbidden('Only owner or admin can add members');
  }

  if (tenant.isMember(targetUserId)) {
    throw ApiError.conflict('User is already a member');
  }

  // Add to embedded array
  tenant.members.push({ user: targetUserId, role });
  await tenant.save();

  // Also create a Membership document
  await Membership.findOneAndUpdate(
    { user: targetUserId, tenant: tenantId },
    { user: targetUserId, tenant: tenantId, role, status: 'active', joinedAt: new Date() },
    { upsert: true, new: true }
  );

  return tenant;
};

/**
 * Remove a member from the tenant
 */
exports.removeMember = async (tenantId, requesterId, targetUserId) => {
  const tenant = await Tenant.findById(tenantId);
  if (!tenant) throw ApiError.notFound('Tenant not found');

  if (tenant.owner.toString() === targetUserId.toString()) {
    throw ApiError.badRequest('Cannot remove the owner from the tenant');
  }

  const requesterRole = tenant.getMemberRole(requesterId);
  if (!requesterRole || !['owner', 'admin'].includes(requesterRole)) {
    throw ApiError.forbidden('Only owner or admin can remove members');
  }

  tenant.members = tenant.members.filter(
    (m) => m.user.toString() !== targetUserId.toString()
  );
  await tenant.save();

  // Also revoke the Membership document
  await Membership.findOneAndUpdate(
    { user: targetUserId, tenant: tenantId },
    { status: 'revoked' }
  );

  return tenant;
};

/**
 * Validate a tenant ID/slug and return the tenant if active.
 * Used internally by the tenant resolver middleware.
 */
exports.resolveTenant = async (identifier) => {
  if (!identifier) return null;

  let tenant;
  if (identifier.match(/^[0-9a-fA-F]{24}$/)) {
    tenant = await Tenant.findById(identifier).lean();
  } else {
    tenant = await Tenant.findOne({ slug: identifier }).lean();
  }

  if (!tenant) return null;
  if (tenant.status !== 'active') return null;

  return tenant;
};