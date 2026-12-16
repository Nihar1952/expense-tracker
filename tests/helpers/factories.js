const User = require('../../src/models/User');
const Expense = require('../../src/models/Expense');
const { signToken } = require('../../src/utils/token');
const { ROLES } = require('../../src/config/constants');

const PASSWORD = 'Sup3rSecret!';
let counter = 0;

const createUser = (role = ROLES.EMPLOYEE, overrides = {}) => {
  counter += 1;
  return User.create({
    name: `Test User ${counter}`,
    email: `user${counter}@example.com`,
    password: PASSWORD,
    role,
    ...overrides,
  });
};

// Usage: request(app).get('/x').set(authHeader(user))
const authHeader = (user) => ({ Authorization: `Bearer ${signToken(user)}` });

const validExpense = (overrides = {}) => ({
  title: 'Client dinner',
  amount: 250.5,
  category: 'MEALS',
  expenseDate: '2025-01-10',
  ...overrides,
});

// Inserts directly through the model, bypassing the API.
const createExpenseFor = (user, overrides = {}) =>
  Expense.create({
    title: 'Seeded expense',
    amountMinor: 10000,
    category: 'TRAVEL',
    expenseDate: new Date('2025-01-10'),
    createdBy: user._id,
    ...overrides,
  });

// Every failure in this API must use the same JSON envelope.
const expectErrorShape = (res, statusCode) => {
  expect(res.status).toBe(statusCode);
  expect(res.headers['content-type']).toMatch(/application\/json/);
  expect(res.body.success).toBe(false);
  expect(res.body.error.statusCode).toBe(statusCode);
  expect(typeof res.body.error.message).toBe('string');
};

module.exports = {
  PASSWORD,
  createUser,
  authHeader,
  validExpense,
  createExpenseFor,
  expectErrorShape,
};
