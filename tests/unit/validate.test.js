import { validate } from '../../src/middlewares/validate.js';
import Joi from 'joi';

describe('Validation Middleware', () => {
  it('should pass valid data', () => {
    const schema = Joi.object({ name: Joi.string().required() });
    const req = { body: { name: 'Test' } };
    const res = {};
    const next = jest.fn();
    
    validate(schema)(req, res, next);
    expect(next).toHaveBeenCalled();
  });

  it('should reject invalid data', () => {
    const schema = Joi.object({ name: Joi.string().required() });
    const req = { body: {} };
    const res = { 
      status: jest.fn().mockReturnThis(), 
      json: jest.fn() 
    };
    const next = jest.fn();
    
    validate(schema)(req, res, next);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(next).not.toHaveBeenCalled();
  });

  it('should return all validation errors', () => {
    const schema = Joi.object({ 
      name: Joi.string().required(),
      email: Joi.string().email().required()
    });
    const req = { body: {} };
    const res = { 
      status: jest.fn().mockReturnThis(), 
      json: jest.fn() 
    };
    const next = jest.fn();
    
    validate(schema)(req, res, next);
    expect(res.json).toHaveBeenCalled();
    const errors = res.json.mock.calls[0][0].errors;
    expect(errors.length).toBeGreaterThan(1);
  });
});
