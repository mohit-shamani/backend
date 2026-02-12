const express = require('express');
const healthRoutes = require('./health.routes');
const tenantRoutes = require('./tenant.routes');
const membershipRoutes = require('./membership.routes');
const boardRoutes = require('./board.routes');
const listRoutes = require('./list.routes');
const taskRoutes = require('./task.routes');

const router = express.Router();

/**
 * API Routes Index
 * All routes are mounted here with their respective prefixes
 */

// Health check routes (public)
router.use('/health', healthRoutes);

// Tenant management routes
router.use('/tenants', tenantRoutes);

// Membership & invitation routes
router.use('/memberships', membershipRoutes);

// Board routes (tenant-scoped)
router.use('/boards', boardRoutes);

// List routes (tenant-scoped)
router.use('/lists', listRoutes);

// Task routes (tenant-scoped)
router.use('/tasks', taskRoutes);

// Add more routes here as the application grows:
// router.use('/auth', authRoutes);
// router.use('/users', userRoutes);

module.exports = router;
