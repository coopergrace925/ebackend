import { redis } from '../config/redis.js';
import { logger } from '../config/logger.js';

export const cache = (duration = 300) => {
  return async (req, res, next) => {
    if (req.method !== 'GET') {
      return next();
    }

    const key = `cache:${req.originalUrl}`;

    try {
      const cached = await redis.get(key);
      
      if (cached) {
        logger.info(`Cache hit: ${key}`);
        return res.json(JSON.parse(cached));
      }

      res.originalJson = res.json;
      res.json = function(data) {
        redis.setex(key, duration, JSON.stringify(data));
        logger.info(`Cache set: ${key}`);
        res.originalJson(data);
      };
      
      next();
    } catch (error) {
      logger.error('Cache error:', error);
      next();
    }
  };
};

export const clearCache = (pattern = '*') => {
  return async (req, res, next) => {
    try {
      const keys = await redis.keys(`cache:${pattern}`);
      if (keys.length > 0) {
        await redis.del(...keys);
        logger.info(`Cache cleared: ${keys.length} keys`);
      }
    } catch (error) {
      logger.error('Cache clear error:', error);
    }
    next();
  };
};
