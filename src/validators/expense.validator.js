const Joi = require('joi');
const { EXPENSE_STATUS, EXPENSE_CATEGORIES, CURRENCIES } = require('../config/constants');
const { toMinorUnits } = require('../utils/money');

// Accepts 250.5 or "250.50"; rejects negatives, zero, 3+ decimals, objects, arrays.
const amountRule = Joi.any().custom((value, helpers) => {
  try {
    toMinorUnits(value);
    return value;
  } catch (err) {
    return helpers.message(err.message);
  }
});

const objectId = Joi.string().hex().length(24);

const fields = {
  title: Joi.string().trim().min(3).max(100),
  description: Joi.string().trim().max(500).allow(''),
  amount: amountRule,
  currency: Joi.string().uppercase().valid(...CURRENCIES),
  category: Joi.string().valid(...EXPENSE_CATEGORIES),
  expenseDate: Joi.date().iso().max('now').messages({
    'date.max': 'Expense date cannot be in the future',
    'date.format': 'Expense date must be an ISO date, e.g. 2026-09-18',
  }),
};

const createExpenseSchema = Joi.object({
  title: fields.title.required(),
  description: fields.description,
  amount: fields.amount.required(),
  currency: fields.currency,
  category: fields.category.required(),
  expenseDate: fields.expenseDate.required(),
});

// Every field optional, but at least one must be present.
const updateExpenseSchema = Joi.object(fields).min(1);

const idParamSchema = Joi.object({
  id: objectId.required(),
});

const reviewExpenseSchema = Joi.object({
  decision: Joi.string()
    .valid(EXPENSE_STATUS.APPROVED, EXPENSE_STATUS.REJECTED)
    .required(),
  comment: Joi.string().trim().max(500).allow(''),
});

const listExpensesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  status: Joi.string().valid(...Object.values(EXPENSE_STATUS)),
  category: Joi.string().valid(...EXPENSE_CATEGORIES),
  sort: Joi.string().valid('newest', 'oldest').default('newest'),
});

module.exports = {
  createExpenseSchema,
  updateExpenseSchema,
  idParamSchema,
  reviewExpenseSchema,
  listExpensesQuerySchema,
};