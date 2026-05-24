import { Request, Response, NextFunction } from 'express';

type AsyncHandler<T extends Request = Request> = (
  req: T,
  res: Response,
  next: NextFunction
) => Promise<any> | void;

export const catchAsyncError = <T extends Request = Request>(fn: AsyncHandler<T>) => {
  return (req: Request, res: Response, next: NextFunction) => {
    return Promise.resolve(fn(req as T, res, next)).catch((err) => next(err));
  };
};
