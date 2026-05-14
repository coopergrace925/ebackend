import { logger } from "../config/logger.js";

export const globalErrorHandling = (err, req, res, next) => {
  let error = err.message;
  let code = err.statuscode || 500;
  
  logger.error(`${code} - ${error} - ${req.originalUrl} - ${req.method} - ${req.ip}`, { stack: err.stack });
  
  process.env.MODE == "dev"
    ? res.status(code).json({ error, stack: err.stack })
    : res.status(code).json({ error });
};
