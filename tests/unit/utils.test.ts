import { jest } from '@jest/globals';
import { AppError } from '../../src/utils/AppError.js';
import { catchAsyncError } from '../../src/utils/catchAsyncError.js';
import type { Request, Response, NextFunction } from 'express';

describe('AppError', () => {
  it('should create error with message and status', () => {
    const error = new AppError('Test error', 400);
    expect(error.message).toBe('Test error');
    expect(error.statuscode).toBe(400);
  });
});

describe('catchAsyncError', () => {
  it('should catch async errors', async () => {
    const asyncFn = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
      throw new Error('Async error');
    });

    const next = jest.fn() as jest.Mock;
    await asyncFn({} as Request, {} as Response, next);
    
    expect(next).toHaveBeenCalled();
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it('should pass through successful execution', async () => {
    const asyncFn = catchAsyncError(async (req: Request, res: Response, next: NextFunction) => {
      res.json({ success: true });
    });

    const res = { json: jest.fn() } as unknown as Response;
    const next = jest.fn() as jest.Mock;
    await asyncFn({} as Request, res, next);
    
    expect((res as any).json).toHaveBeenCalledWith({ success: true });
    expect(next).not.toHaveBeenCalled();
  });
});
