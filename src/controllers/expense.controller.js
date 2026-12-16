const Expense = require('../models/Expense');
const AuditLog = require('../models/AuditLog');
const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { toMinorUnits, fromMinorUnits } = require('../utils/money');
const { ROLES, EXPENSE_STATUS } = require('../config/constants');

const USER_POPULATE_FIELDS = 'name email';

const serializeUserRef = (user) => {
  if (!user) return null;
  if (typeof user === 'object' && user._id) {
    return {
      id: String(user._id),
      name: user.name,
      email: user.email,
    };
  }
  return String(user);
};

// Shape every response the same way, and expose a display amount.
const serialize = (expense) => {
  const { __v, _id, amountMinor, createdBy, reviewedBy, ...rest } =
    typeof expense.toObject === 'function' ? expense.toObject() : expense;

  return {
    id: String(_id),
    ...rest,
    createdBy: serializeUserRef(createdBy),
    reviewedBy: serializeUserRef(reviewedBy),
    amountMinor,
    amount: fromMinorUnits(amountMinor),
  };
};

const isManager = (user) => user.role === ROLES.MANAGER;

/**
 * Employees may only touch their own expenses. For anyone else's, we answer 404
 * rather than 403, so we never confirm that another person's record exists.
 */
const findAccessibleExpense = async (id, user) => {
  const expense = await Expense.findById(id)
    .populate('createdBy', USER_POPULATE_FIELDS)
    .populate('reviewedBy', USER_POPULATE_FIELDS);

  const ownerId = expense?.createdBy?._id || expense?.createdBy;
  if (!expense || (!isManager(user) && String(ownerId) !== String(user._id))) {
    throw new ApiError(404, 'Expense not found');
  }

  return expense;
};

/* POST /api/v1/expenses */
const createExpense = asyncHandler(async (req, res) => {
  const { title, description, amount, currency, category, expenseDate } = req.validated.body;

  const expense = await Expense.create({
    title,
    description,
    amountMinor: toMinorUnits(amount),
    currency,
    category,
    expenseDate,
    createdBy: req.user._id, // from the authenticated identity, never from the request body
  });

  await expense.populate([
    { path: 'createdBy', select: USER_POPULATE_FIELDS },
    { path: 'reviewedBy', select: USER_POPULATE_FIELDS },
  ]);

  res.status(201).json({ success: true, data: serialize(expense) });
});

/* GET /api/v1/expenses */
const listExpenses = asyncHandler(async (req, res) => {
  const { page, limit, status, category, sort } = req.validated.query;

  const filter = {};
  if (!isManager(req.user)) filter.createdBy = req.user._id; // employees: own records only
  if (status) filter.status = status;
  if (category) filter.category = category;

  const direction = sort === 'oldest' ? 1 : -1;

  const [expenses, total] = await Promise.all([
    Expense.find(filter)
      .sort({ createdAt: direction, _id: direction }) // _id breaks ties so paging is stable
      .skip((page - 1) * limit)
      .limit(limit)
      .populate('createdBy', USER_POPULATE_FIELDS)
      .populate('reviewedBy', USER_POPULATE_FIELDS)
      .lean(),
    Expense.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: expenses.map(serialize),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

/* GET /api/v1/expenses/:id */
const getExpense = asyncHandler(async (req, res) => {
  const expense = await findAccessibleExpense(req.validated.params.id, req.user);
  res.status(200).json({ success: true, data: serialize(expense) });
});

/* PATCH /api/v1/expenses/:id  (owner only, PENDING only) */
const updateExpense = asyncHandler(async (req, res) => {
  const expense = await Expense.findOne({
    _id: req.validated.params.id,
    createdBy: req.user._id,
  });

  if (!expense) throw new ApiError(404, 'Expense not found');

  if (expense.status !== EXPENSE_STATUS.PENDING) {
    throw new ApiError(409, `A ${expense.status} expense can no longer be edited`);
  }

  const { amount, ...rest } = req.validated.body;
  expense.set(rest); // safe: Joi already whitelisted these keys
  if (amount !== undefined) expense.amountMinor = toMinorUnits(amount);

  await expense.save(); // save() re-runs the schema validators
  await expense.populate([
    { path: 'createdBy', select: USER_POPULATE_FIELDS },
    { path: 'reviewedBy', select: USER_POPULATE_FIELDS },
  ]);

  res.status(200).json({ success: true, data: serialize(expense) });
});

/* PATCH /api/v1/expenses/:id/review  (managers only) */
const reviewExpense = asyncHandler(async (req, res) => {
  const { decision, comment } = req.validated.body;

  const expense = await Expense.findById(req.validated.params.id);
  if (!expense) throw new ApiError(404, 'Expense not found');

  const previousStatus = expense.status;

  // Enforces the state machine, four-eyes rule, and rejection comment from Phase 2.
  expense.transitionTo(decision, req.user._id, comment);

  await expense.save();

  await AuditLog.create({
    expense: expense._id,
    performedBy: req.user._id,
    action: decision,
    previousStatus,
    newStatus: expense.status,
    comment: expense.reviewComment,
  });

  await expense.populate([
    { path: 'createdBy', select: USER_POPULATE_FIELDS },
    { path: 'reviewedBy', select: USER_POPULATE_FIELDS },
  ]);

  res.status(200).json({ success: true, data: serialize(expense) });
});

module.exports = { createExpense, listExpenses, getExpense, updateExpense, reviewExpense };