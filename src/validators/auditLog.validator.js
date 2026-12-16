const Joi = require('joi');
const { EXPENSE_STATUS } = require('../config/constants');

const objectId = Joi.string().hex().length(24);

const listAuditLogsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  expenseId: objectId,
  action: Joi.string().valid(EXPENSE_STATUS.APPROVED, EXPENSE_STATUS.REJECTED),
});

module.exports = { listAuditLogsQuerySchema };
