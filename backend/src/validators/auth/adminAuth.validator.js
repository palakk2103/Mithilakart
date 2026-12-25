const Joi = require('joi');
const { PASSWORD } = require('../../constants/auth');

const adminLoginSchema = Joi.object({
  email: Joi.string().trim().email().required(),
  password: Joi.string().min(PASSWORD.MIN_LENGTH).required(),
  deviceId: Joi.string().trim().max(100).optional(),
});

const adminChangePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: Joi.string().min(PASSWORD.ADMIN_MIN_LENGTH).required(),
});

// Settings -> My Account. The current password is demanded by the service when the email changes.
const adminProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(80).optional(),
  email: Joi.string().trim().lowercase().email().optional(),
  currentPassword: Joi.string().optional().allow(''),
}).or('name', 'email');

const refreshTokenSchema = Joi.object({
  refreshToken: Joi.string().trim().required(),
  deviceId: Joi.string().trim().max(100).optional(),
});

const logoutSchema = Joi.object({
  refreshToken: Joi.string().trim().optional(),
});

module.exports = {
  adminLoginSchema,
  adminChangePasswordSchema,
  adminProfileSchema,
  refreshTokenSchema,
  logoutSchema,
};
