import Joi from "joi";

const createCouponValidation = Joi.object({
  code: Joi.string().required().trim(),
  type: Joi.string().valid("PERCENTAGE", "FIXED_AMOUNT").default("PERCENTAGE"),
  discount: Joi.number().required().min(0),
  expires: Joi.date().required(),
  startsAt: Joi.date().optional(),
  minCartValue: Joi.number().min(0).default(0),
  usageLimit: Joi.number().integer().min(1).optional(),
  productRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
  categoryRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
  subcategoryRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
});

const getSpecificCouponValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

const updateCouponValidation = Joi.object({
  id: Joi.string().uuid().required(),
  code: Joi.string().trim(),
  type: Joi.string().valid("PERCENTAGE", "FIXED_AMOUNT"),
  discount: Joi.number().min(0),
  expires: Joi.date(),
  startsAt: Joi.date().optional(),
  minCartValue: Joi.number().min(0),
  usageLimit: Joi.number().integer().min(1).allow(null).optional(),
  productRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
  categoryRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
  subcategoryRestrictions: Joi.array().items(Joi.string().uuid()).optional(),
});

const deleteCouponValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export {
  createCouponValidation,
  getSpecificCouponValidation,
  updateCouponValidation,
  deleteCouponValidation,
};
