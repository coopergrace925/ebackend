import { Request, Response, NextFunction } from 'express';
import { logger } from '../config/logger.js';

export const globalErrorHandling = (
  err: Error & { statuscode?: number },
  req: Request,
  res: Response,
  next: NextFunction
): void => {
  const error = err.message;
  const code = err.statuscode || 500;

  logger.error(
    `${code} - ${error} - ${req.originalUrl} - ${req.method} - ${req.ip}`,
    { stack: err.stack }
  );

  process.env.MODE == 'dev'
    ? res.status(code).json({ error, stack: err.stack })
    : res.status(code).json({ error });
};
