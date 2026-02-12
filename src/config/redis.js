const Redis = require('ioredis');
const logger = require('../utils/logger');

/**
 * Redis client configuration
 * Falls back gracefully if Redis is unavailable (non-blocking)
 */

let redisClient = null;
let isRedisConnected = false;

const connectRedis = () => {
  const redisUrl = process.env.REDIS_URL || 'redis://localhost:6379';

  redisClient = new Redis(redisUrl, {
    maxRetriesPerRequest: 3,
    retryStrategy(times) {
      if (times > 5) {
        logger.warn('Redis: Max retries reached, giving up reconnection');
        return null; // stop retrying
      }
      return Math.min(times * 200, 2000);
    },
    lazyConnect: true,
  });

  redisClient.on('connect', () => {
    isRedisConnected = true;
    logger.info('✅ Redis connected');
  });

  redisClient.on('error', (err) => {
    isRedisConnected = false;
    logger.warn(`Redis error: ${err.message}`);
  });

  redisClient.on('close', () => {
    isRedisConnected = false;
    logger.warn('Redis connection closed');
  });

  // Attempt connection (non-blocking)
  redisClient.connect().catch((err) => {
    logger.warn(`Redis connection failed: ${err.message}. App will continue without cache.`);
  });

  return redisClient;
};

/**
 * Cache helper — GET
 * Returns null if Redis is unavailable (graceful degradation)
 */
const getCache = async (key) => {
  if (!isRedisConnected) return null;
  try {
    const data = await redisClient.get(key);
    return data ? JSON.parse(data) : null;
  } catch (err) {
    logger.warn(`Redis GET error: ${err.message}`);
    return null;
  }
};

/**
 * Cache helper — SET with TTL (default 5 minutes)
 */
const setCache = async (key, value, ttlSeconds = 300) => {
  if (!isRedisConnected) return;
  try {
    await redisClient.set(key, JSON.stringify(value), 'EX', ttlSeconds);
  } catch (err) {
    logger.warn(`Redis SET error: ${err.message}`);
  }
};

/**
 * Cache helper — DELETE (invalidate)
 */
const deleteCache = async (pattern) => {
  if (!isRedisConnected) return;
  try {
    if (pattern.includes('*')) {
      const keys = await redisClient.keys(pattern);
      if (keys.length > 0) await redisClient.del(...keys);
    } else {
      await redisClient.del(pattern);
    }
  } catch (err) {
    logger.warn(`Redis DEL error: ${err.message}`);
  }
};

/**
 * Close Redis connection (for graceful shutdown)
 */
const closeRedis = async () => {
  if (redisClient) {
    await redisClient.quit();
    logger.info('✅ Redis connection closed');
  }
};

module.exports = {
  connectRedis,
  getCache,
  setCache,
  deleteCache,
  closeRedis,
  getClient: () => redisClient,
  isConnected: () => isRedisConnected,
};
