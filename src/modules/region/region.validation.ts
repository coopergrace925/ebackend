import Joi from "joi";

const createRegionValidation = Joi.object({
  name: Joi.string().min(2).max(50).required().trim(),
  currencyCode: Joi.string().length(3).uppercase().required().trim(),
  taxRate: Joi.number().min(0).max(1).optional().default(0),
});

const updateRegionValidation = Joi.object({
  name: Joi.string().min(2).max(50).optional().trim(),
  currencyCode: Joi.string().length(3).uppercase().optional().trim(),
  taxRate: Joi.number().min(0).max(1).optional(),
});

const addProductPriceValidation = Joi.object({
  productId: Joi.string().uuid().required(),
  amount: Joi.number().positive().required(),
});

export {
  createRegionValidation,
  updateRegionValidation,
  addProductPriceValidation,
};
