import Joi from "joi";

const addAddressValidation = Joi.object({
  city: Joi.string(),
  street: Joi.string(),
  phone: Joi.string(),
});

const deleteAddressValidation = Joi.object({
  address: Joi.string().uuid().required(),
});

export { addAddressValidation, deleteAddressValidation };
