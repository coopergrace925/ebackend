import { Request, Response, NextFunction } from 'express';
import { redis } from '../config/redis.js';
import { logger } from '../config/logger.js';

export const cache = (duration: number = 300) => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    if (req.method !== 'GET') {
      return next();
    }

    const key = `cache:${req.originalUrl}`;

    try {
      const cached = await redis.get(key);

      if (cached) {
        logger.info(`Cache hit: ${key}`);
        res.json(JSON.parse(cached));
        return;
      }

      const originalJson = res.json.bind(res);

      res.json = function (data: unknown) {
        redis.setex(key, duration, JSON.stringify(data));
        logger.info(`Cache set: ${key}`);
        return originalJson(data);
      } as Response['json'];

      next();
    } catch (error) {
      logger.error('Cache error:', error);
      next();
    }
  };
};

export const clearCache = (pattern: string = '*') => {
  return async (req: Request, res: Response, next: NextFunction): Promise<void> => {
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
