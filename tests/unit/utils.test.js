import { AppError } from '../../src/utils/AppError.js';
import { catchAsyncError } from '../../src/utils/catchAsyncError.js';

describe('AppError', () => {
  it('should create error with message and status', () => {
    const error = new AppError('Test error', 400);
    expect(error.message).toBe('Test error');
    expect(error.statusCode).toBe(400);
  });
});

describe('catchAsyncError', () => {
  it('should catch async errors', async () => {
    const asyncFn = catchAsyncError(async (req, res, next) => {
      throw new Error('Async error');
    });

    const next = jest.fn();
    await asyncFn({}, {}, next);
    
    expect(next).toHaveBeenCalled();
    expect(next.mock.calls[0][0]).toBeInstanceOf(Error);
  });

  it('should pass through successful execution', async () => {
    const asyncFn = catchAsyncError(async (req, res, next) => {
      res.json({ success: true });
    });

    const res = { json: jest.fn() };
    const next = jest.fn();
    await asyncFn({}, res, next);
    
    expect(res.json).toHaveBeenCalledWith({ success: true });
    expect(next).not.toHaveBeenCalled();
  });
});
