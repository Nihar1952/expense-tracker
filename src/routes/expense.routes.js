const express = require('express');
const controller = require('../controllers/expense.controller');
const validate = require('../middleware/validate');
const authorize = require('../middleware/authorize');
const devAuth = require('../middleware/devAuth'); // Phase 4: replaced by JWT auth
const { ROLES } = require('../config/constants');
const {
  createExpenseSchema,
  updateExpenseSchema,
  idParamSchema,
  reviewExpenseSchema,
  listExpensesQuerySchema,
} = require('../validators/expense.validator');

const router = express.Router();

// Every route below requires an identified user.
router.use(devAuth);

router.post('/', validate(createExpenseSchema), controller.createExpense);

router.get('/', validate(listExpensesQuerySchema, 'query'), controller.listExpenses);

router.get('/:id', validate(idParamSchema, 'params'), controller.getExpense);

router.patch(
  '/:id',
  validate(idParamSchema, 'params'),
  validate(updateExpenseSchema),
  controller.updateExpense
);

router.patch(
  '/:id/review',
  authorize(ROLES.MANAGER),
  validate(idParamSchema, 'params'),
  validate(reviewExpenseSchema),
  controller.reviewExpense
);

module.exports = router;