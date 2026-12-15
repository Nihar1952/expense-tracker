const config = require('../config/env');
const ApiError = require('../utils/ApiError');

// Convert known library errors into our own ApiError shape.
const normalizeError = (err) => {
  if (err.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return new ApiError(400, 'Validation failed', details);
  }

  if (err.name === 'CastError') {
    return new ApiError(400, `Invalid value for field: ${err.path}`);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field';
    return new ApiError(409, `A record with this ${field} already exists`);
  }

  // Malformed JSON body from express.json()
  if (err.type === 'entity.parse.failed') {
    return new ApiError(400, 'Request body contains invalid JSON');
  }

  if (err.type === 'entity.too.large') {
    return new ApiError(413, 'Request body is too large');
  }
    if (err.name === 'VersionError') {
    return new ApiError(409, 'This record was changed by someone else. Reload and try again');
  }
  return err;
};

// Express identifies error middleware by its FOUR parameters.
// eslint-disable-next-line no-unused-vars
const errorHandler = (rawErr, req, res, next) => {
  const err = normalizeError(rawErr);
  const statusCode = err.statusCode || 500;
  const isOperational = err.isOperational === true;

  if (!isOperational) {
    console.error('UNEXPECTED ERROR:', rawErr);
  }

  const message = !isOperational && config.isProduction
    ? 'An internal server error occurred'
    : err.message;

  const response = {
    success: false,
    error: { statusCode, message },
  };

  if (err.details) {
    response.error.details = err.details;
  }

  if (!config.isProduction) {
    response.error.stack = err.stack;
  }

  res.status(statusCode).json(response);
};

module.exports = errorHandler;