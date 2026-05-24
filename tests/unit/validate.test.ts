import { jest } from '@jest/globals';
import { validate } from '../../src/middlewares/validate.js';
import Joi from 'joi';
import type { Request, Response, NextFunction } from 'express';

describe('Validation Middleware', () => {
  it('should pass valid data', () => {
    const schema = Joi.object({ name: Joi.string().required() });
    const req = { body: { name: 'Test' } } as unknown as Request;
    const res = {} as Response;
    const next: jest.Mock = jest.fn();
    
    validate(schema)(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('should reject invalid data', () => {
    const schema = Joi.object({ name: Joi.string().required() });
    const req = { body: {} } as unknown as Request;
    const res = { 
      status: jest.fn().mockReturnThis(), 
      json: jest.fn() 
    } as unknown as Response;
    const next: jest.Mock = jest.fn();
    
    validate(schema)(req, res, next);
    expect((res as any).status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return all validation errors', () => {
    const schema = Joi.object({ 
      name: Joi.string().required(),
      email: Joi.string().email().required()
    });
    const req = { body: {} } as unknown as Request;
    const res = { 
      status: jest.fn().mockReturnThis(), 
      json: jest.fn() 
    } as unknown as Response;
    const next: jest.Mock = jest.fn();
    
    validate(schema)(req, res, next);
    expect((res as any).json).toHaveBeenCalled();
    const errors = (res as any).json.mock.calls[0][0].errors;
    expect(errors.length).toBeGreaterThan(1);
  });
});
