import Joi from "joi";

const addBrandValidation = Joi.object({
  name: Joi.string().required().trim(),
});

const updateBrandValidation = Joi.object({
  name: Joi.string().required().trim(),
  id: Joi.string().uuid().required(),
});

const deleteBrandValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export { addBrandValidation, updateBrandValidation, deleteBrandValidation };
