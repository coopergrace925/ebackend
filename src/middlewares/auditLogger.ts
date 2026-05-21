import { Request, Response, NextFunction } from 'express';
import { AuditAction } from '@prisma/client';
import { prisma } from '../../Database/dbConnection.js';
import { logger } from '../config/logger.js';

interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: string;
  };
}

const actionMap: Record<string, AuditAction | undefined> = {
  POST: AuditAction.CREATE,
  PUT: AuditAction.UPDATE,
  PATCH: AuditAction.UPDATE,
  DELETE: AuditAction.DELETE,
};

export const auditLog = (resource: string) => {
  return async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
    const originalJson = res.json.bind(res);

    res.json = function (data: unknown) {
      (async () => {
        try {
          if (req.user && res.statusCode < 400) {
            const action = actionMap[req.method];

            if (action) {
              const responseData = data as Record<string, unknown> | null;
              const nestedData = responseData?.data as Record<string, unknown> | undefined;

              await prisma.auditLog.create({
                data: {
                  userId: req.user!.id,
                  action,
                  resource,
                  resourceId:
                    (responseData?.id as string) ??
                    (nestedData?.id as string) ??
                    req.params.id ??
                    null,
                  changes: req.body ?? undefined,
                  ip: req.ip ?? null,
                  userAgent: req.get('user-agent') ?? null,
                },
              });

              logger.info(`Audit: ${action} ${resource} by ${req.user!.email}`);
            }
          }
        } catch (error) {
          logger.error('Audit log error:', error);
        }
      })();

      return originalJson(data);
    } as Response['json'];

    next();
  };
};
