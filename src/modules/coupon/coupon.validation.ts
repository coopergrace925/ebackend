import Joi from "joi";

const createCouponValidation = Joi.object({
  code: Joi.string().required().trim(),
  expires: Joi.date().required(),
  discount: Joi.number().required().min(0),
});

const getSpecificCouponValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

const updateCouponValidation = Joi.object({
  id: Joi.string().uuid().required(),
  code: Joi.string().trim(),
  expires: Joi.date(),
  discount: Joi.number().min(0),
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
