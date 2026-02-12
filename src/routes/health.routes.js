const express = require('express');
const mongoose = require('mongoose');
const { ApiResponse, asyncHandler } = require('../utils');

const router = express.Router();

/**
 * @route   GET /api/health
 * @desc    Basic health check
 * @access  Public
 */
router.get('/', (req, res) => {
  ApiResponse.ok(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  }, 'Server is healthy');
});

/**
 * @route   GET /api/health/db
 * @desc    Database connectivity check
 * @access  Public
 */
router.get('/db', asyncHandler(async (req, res) => {
  const dbState = mongoose.connection.readyState;
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };

  const isConnected = dbState === 1;

  if (!isConnected) {
    return res.status(503).json({
      success: false,
      message: 'Database is not connected',
      data: {
        status: states[dbState] || 'unknown',
      },
    });
  }

  ApiResponse.ok(res, {
    status: states[dbState],
    host: mongoose.connection.host,
    name: mongoose.connection.name,
  }, 'Database connected');
}));

/**
 * @route   GET /api/health/detailed
 * @desc    Detailed system health check
 * @access  Public
 */
router.get('/detailed', asyncHandler(async (req, res) => {
  const memoryUsage = process.memoryUsage();

  ApiResponse.ok(res, {
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: {
      heapUsed: `${Math.round(memoryUsage.heapUsed / 1024 / 1024)} MB`,
      heapTotal: `${Math.round(memoryUsage.heapTotal / 1024 / 1024)} MB`,
      rss: `${Math.round(memoryUsage.rss / 1024 / 1024)} MB`,
    },
    database: {
      status: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    },
    environment: process.env.NODE_ENV,
  }, 'Detailed health check');
}));

module.exports = router;
