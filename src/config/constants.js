const ROLES = Object.freeze({
  EMPLOYEE: 'EMPLOYEE',
  MANAGER: 'MANAGER',
});

const EXPENSE_STATUS = Object.freeze({
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  REJECTED: 'REJECTED',
});

const EXPENSE_CATEGORIES = Object.freeze([
  'TRAVEL',
  'MEALS',
  'ACCOMMODATION',
  'EQUIPMENT',
  'TRAINING',
  'OTHER',
]);

// ISO 4217 currency codes
const CURRENCIES = Object.freeze(['INR', 'USD', 'EUR', 'GBP']);

module.exports = { ROLES, EXPENSE_STATUS, EXPENSE_CATEGORIES, CURRENCIES };