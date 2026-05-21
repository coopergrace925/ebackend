import Joi from "joi";

const addReviewValidation = Joi.object({
  text: Joi.string().trim().required(),
  productId: Joi.string().uuid().required(),
  rate: Joi.number().default(1),
});

const getSpecificReviewValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

const updateReviewValidation = Joi.object({
  id: Joi.string().uuid().required(),
  text: Joi.string().trim(),
  rate: Joi.number(),
});

const deleteReviewValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export {
  addReviewValidation,
  getSpecificReviewValidation,
  updateReviewValidation,
  deleteReviewValidation,
};
