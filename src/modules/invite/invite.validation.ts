import Joi from "joi";

const createInviteValidation = Joi.object({
  email: Joi.string().email().required().trim(),
  role: Joi.string().valid("ADMIN", "USER").optional(),
});

const acceptInviteValidation = Joi.object({
  token: Joi.string().required(),
  name: Joi.string().required().trim(),
  password: Joi.string().min(6).required(),
});

const deleteInviteValidation = Joi.object({
  id: Joi.string().uuid().required(),
});

export { createInviteValidation, acceptInviteValidation, deleteInviteValidation };
