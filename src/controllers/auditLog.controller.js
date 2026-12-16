const AuditLog = require('../models/AuditLog');
const asyncHandler = require('../utils/asyncHandler');

const serialize = (log) => {
  const { __v, _id, ...rest } =
    typeof log.toObject === 'function' ? log.toObject() : log;

  return {
    id: String(_id),
    ...rest,
  };
};

/* GET /api/v1/audit-logs  (managers only) */
const listAuditLogs = asyncHandler(async (req, res) => {
  const { page, limit, expenseId, action } = req.validated.query;

  const filter = {};
  if (expenseId) filter.expense = expenseId;
  if (action) filter.action = action;

  const [logs, total] = await Promise.all([
    AuditLog.find(filter)
      .sort({ createdAt: -1, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    AuditLog.countDocuments(filter),
  ]);

  res.status(200).json({
    success: true,
    data: logs.map(serialize),
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
  });
});

module.exports = { listAuditLogs };
