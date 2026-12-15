const config = require('../config/env');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');

// SAFETY: this lets anyone impersonate any user. It must never run in production.
// Failing at load time means a misconfigured deploy refuses to start.
if (config.isProduction) {
  throw new Error('devAuth is a development-only stand-in and must not run in production');
}

/**
 * TEMPORARY. Reads the caller's identity from an "x-user-id" header.
 * Phase 4 replaces this with JWT verification. Everything downstream
 * only depends on req.user, so nothing else will need to change.
 */
const devAuth = asyncHandler(async (req, res, next) => {
  const id = req.get('x-user-id');

  if (!id || !/^[0-9a-fA-F]{24}$/.test(id)) {
    throw new ApiError(401, 'Missing or invalid x-user-id header');
  }

  const user = await User.findById(id);

  if (!user || !user.isActive) {
    throw new ApiError(401, 'User not found or deactivated');
  }

  req.user = user;
  next();
});

module.exports = devAuth;