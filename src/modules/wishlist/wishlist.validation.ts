import Joi from "joi";

const addToWishListValidation = Joi.object({
  productId: Joi.string().uuid().required(),
});

const deleteFromWishListValidation = Joi.object({
  productId: Joi.string().uuid().required(),
});

export { addToWishListValidation, deleteFromWishListValidation };
