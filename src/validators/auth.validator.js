const Joi = require('joi');

const email = Joi.string().trim().lowercase().email().max(254);

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: email.required(),
  password: Joi.string().min(8).max(72).required(),
  // No "role" key exists here. Because validate() uses allowUnknown:false,
  // a request that includes one is rejected with a 400.
});

const loginSchema = Joi.object({
  email: email.required(),
  // No min length on login: don't reveal the password policy to attackers.
  password: Joi.string().max(72).required(),
});

module.exports = { registerSchema, loginSchema };