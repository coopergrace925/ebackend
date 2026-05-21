import { Request, Response, NextFunction } from 'express';
import Joi from 'joi';

export const validate = (schema: Joi.ObjectSchema) => {
  return (req: Request, res: Response, next: NextFunction): void => {
    const { error } = schema.validate(
      { ...req.body, ...req.params, ...req.query },
      { abortEarly: false }
    );

    if (error) {
      const errors = error.details.map((ele) => ({
        message: ele.message,
        field: ele.path[0],
      }));
      res.status(400).json({ errors });
      return;
    }

    next();
  };
};
