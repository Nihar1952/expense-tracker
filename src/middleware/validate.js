const ApiError = require('../utils/ApiError');

/**
 * validate(schema, 'body' | 'query' | 'params')
 * On success, the cleaned data is placed on req.validated[source].
 * Controllers must read from req.validated, never from raw req.body.
 */
const validate = (schema, source = 'body') => (req, res, next) => {
  const { value, error } = schema.validate(req[source] ?? {}, {
    abortEarly: false,   // report every problem at once, not just the first
    allowUnknown: false, // unexpected fields are an error, not silently ignored
    convert: true,       // "2" → 2 for query params, trim strings, parse ISO dates
  });

  if (error) {
    const details = error.details.map((d) => ({
      field: d.path.join('.') || source,
      message: d.message.replace(/"/g, ''),
    }));
    return next(new ApiError(400, 'Validation failed', details));
  }

  req.validated = { ...req.validated, [source]: value };
  return next();
};

module.exports = validate;