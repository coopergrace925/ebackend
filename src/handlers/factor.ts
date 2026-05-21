import { Request, Response, NextFunction } from 'express';
import { AppError } from '../utils/AppError.js';
import { catchAsyncError } from '../utils/catchAsyncError.js';

type PrismaDelegate = {
  update: (args: any) => Promise<any>;
};

export const deleteOne = (model: PrismaDelegate, name: string) => {
  return catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
    const { id } = req.params;
    const document = await model.update({
      where: { id, deletedAt: null },
      data: { deletedAt: new Date() },
    }).catch(() => null);

    if (document) {
      const response: Record<string, any> = {};
      response[name] = document;
      return res.status(200).json({ message: 'success', ...response });
    }

    return next(new AppError(`${name} was not found`, 404));
  });
};
