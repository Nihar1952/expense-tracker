// Forwards any error from an async handler to Express's error middleware.
// Express 5 does this automatically, but this keeps the code portable
// and makes the intent explicit.
const asyncHandler = (fn) => (req, res, next) => {
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;