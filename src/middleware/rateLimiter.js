const { rateLimit } = require('express-rate-limit');
const ApiError = require('../utils/ApiError');

// Rate limiting is off during tests unless a test explicitly opts in.
const shouldSkip = () =>
  process.env.NODE_ENV === 'test' && process.env.RATE_LIMIT_IN_TESTS !== 'true';

const build = ({ windowMs, limit, message }) =>
  rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7', // sends RateLimit headers so clients can back off
    legacyHeaders: false,
    skip: shouldSkip,
    handler: (req, res, next) => next(new ApiError(429, message)),
  });

// Strict: protects login and registration from brute-force and credential stuffing.
const authLimiter = build({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: 'Too many attempts. Please try again in 15 minutes',
});

// Loose: a general safety net for the whole API.
const apiLimiter = build({
  windowMs: 15 * 60 * 1000,
  limit: 300,
  message: 'Too many requests. Please slow down',
});

module.exports = { authLimiter, apiLimiter };