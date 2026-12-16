const jwt = require('jsonwebtoken');
const config = require('../config/env');

const ISSUER = 'expense-ledger-api';

// The payload carries only the user's ID (the "sub" claim). Role is deliberately NOT in it.
const signToken = (user) =>
  jwt.sign({}, config.jwtSecret, {
    subject: String(user._id),
    expiresIn: config.jwtExpiresIn,
    algorithm: 'HS256',
    issuer: ISSUER,
  });

const verifyToken = (token) =>
  jwt.verify(token, config.jwtSecret, {
    algorithms: ['HS256'], // pin the algorithm
    issuer: ISSUER,
  });

module.exports = { signToken, verifyToken };