import { auditLogModel } from '../../Database/models/auditLog.model.js';
import { logger } from '../config/logger.js';

export const auditLog = (resource) => {
  return async (req, res, next) => {
    const originalJson = res.json;
    
    res.json = async function(data) {
      try {
        if (req.user && res.statusCode < 400) {
          const actionMap = {
            POST: 'CREATE',
            PUT: 'UPDATE',
            PATCH: 'UPDATE',
            DELETE: 'DELETE'
          };
          
          const action = actionMap[req.method];
          
          if (action) {
            await auditLogModel.create({
              userId: req.user._id,
              action,
              resource,
              resourceId: data._id || data.data?._id || req.params.id,
              changes: req.body,
              ip: req.ip,
              userAgent: req.get('user-agent')
            });
            
            logger.info(`Audit: ${action} ${resource} by ${req.user.email}`);
          }
        }
      } catch (error) {
        logger.error('Audit log error:', error);
      }
      
      originalJson.call(this, data);
    };
    
    next();
  };
};
