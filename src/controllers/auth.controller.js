const bcrypt = require('bcryptjs');
const User = require('../models/User');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { signToken } = require('../utils/token');
const config = require('../config/env');

// Computed once at startup. Used so a login for a non-existent email
// takes about as long as one for a real email.
const DUMMY_HASH = bcrypt.hashSync('timing-equalizer-not-a-real-password', 12);

/* POST /api/v1/auth/register */
const register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.validated.body;

  // Role is never read from the request. The schema default (EMPLOYEE) applies.
  const user = await User.create({ name, email, password });

  res.status(201).json({ success: true, data: { user } });
});

/* POST /api/v1/auth/login */
const login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;

  const user = await User.findOne({ email }).select('+password');

  // Always run bcrypt, even when the user doesn't exist (timing-attack defense).
  const passwordOk = await bcrypt.compare(password, user ? user.password : DUMMY_HASH);

  // One message for every failure: unknown email, wrong password, deactivated account.
  if (!user || !passwordOk || !user.isActive) {
    throw new ApiError(401, 'Invalid email or password');
  }

  res.status(200).json({
    success: true,
    data: {
      token: signToken(user),
      tokenType: 'Bearer',
      expiresIn: config.jwtExpiresIn,
      user,
    },
  });
});

/* GET /api/v1/auth/me */
const me = asyncHandler(async (req, res) => {
  res.status(200).json({ success: true, data: { user: req.user } });
});

module.exports = { register, login, me };