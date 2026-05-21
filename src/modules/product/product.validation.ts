import Joi from "joi";

const addProductValidation = Joi.object({
  title: Joi.string().required().trim().min(3),
  imgCover: Joi.string(),
  images: Joi.array().items(Joi.string()),
  descripton: Joi.string().max(100).min(10).required().trim(),
  price: Joi.number().min(0).required().default(0),
  priceAfterDiscount: Joi.number().min(0).default(0),
  quantity: Joi.number().min(0).default(0),
  sold: Joi.number().min(0).default(0),
  category: Joi.string().uuid().required(),
  subcategory: Joi.string().uuid().required(),
  brand: Joi.string().uuid().required(),
  ratingAvg: Joi.number().min(1).max(5),
  ratingCount: Joi.number().min(0),
});

const getSpecificProductValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

const updateProductValidation = Joi.object({
  id: Joi.string().uuid().required(),
  imgCover: Joi.string(),
  images: Joi.array().items(Joi.string()),
  title: Joi.string().required().trim().min(3),
  descripton: Joi.string().max(100).min(10).trim(),
  price: Joi.number().min(0).default(0),
  priceAfterDiscount: Joi.number().min(0).default(0),
  quantity: Joi.number().min(0).default(0),
  sold: Joi.number().min(0).default(0),
  category: Joi.string().uuid(),
  subcategory: Joi.string().uuid(),
  brand: Joi.string().uuid(),
  ratingAvg: Joi.number().min(1).max(5),
  ratingCount: Joi.number().min(0),
});

const deleteProductValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export {
  addProductValidation,
  getSpecificProductValidation,
  updateProductValidation,
  deleteProductValidation,
};
