const { ActivityLog } = require('../models');
const ApiError = require('../utils/ApiError');

/**
 * Log an activity — fire-and-forget (does not throw on failure)
 */
exports.logActivity = async ({ tenantId, userId, action, entityType, entityId, meta = {}, ipAddress }) => {
  try {
    await ActivityLog.create({
      tenant: tenantId,
      user: userId,
      action,
      entityType,
      entityId,
      meta,
      ipAddress,
    });
  } catch (err) {
    // Log errors silently — activity logging should never block business logic
    console.error('[ActivityLog] Failed to log activity:', err.message);
  }
};

/**
 * Get activity logs for a tenant — with pagination & filtering
 */
exports.getActivityLogs = async (tenantId, { page = 1, limit = 20, action, entityType, userId }) => {
  const filter = { tenant: tenantId };

  if (action) filter.action = action;
  if (entityType) filter.entityType = entityType;
  if (userId) filter.user = userId;

  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
      hasNextPage: page * limit < total,
      hasPrevPage: page > 1,
    },
  };
};

/**
 * Get activity logs for a specific entity
 */
exports.getEntityActivity = async (tenantId, entityType, entityId, { page = 1, limit = 10 }) => {
  const filter = { tenant: tenantId, entityType, entityId };
  const skip = (page - 1) * limit;

  const [logs, total] = await Promise.all([
    ActivityLog.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit)
      .lean(),
    ActivityLog.countDocuments(filter),
  ]);

  return {
    logs,
    pagination: {
      page: Number(page),
      limit: Number(limit),
      total,
      totalPages: Math.ceil(total / limit),
    },
  };
};