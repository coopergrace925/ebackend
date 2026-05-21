import Joi from "joi";

const addSubCategoryValidation = Joi.object({
  name: Joi.string().required().min(2).trim(),
  category: Joi.string().uuid().required(),
});

const updateSubCategoryValidation = Joi.object({
  id: Joi.string().uuid().required(),
  name: Joi.string().required().min(2).trim(),
});

const deleteSubCategoryValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export {
  addSubCategoryValidation,
  updateSubCategoryValidation,
  deleteSubCategoryValidation,
};
