const mongoose = require('mongoose');
const ApiError = require('../utils/ApiError');
const {
  EXPENSE_STATUS,
  EXPENSE_CATEGORIES,
  CURRENCIES,
} = require('../config/constants');

// The state machine: which status may move to which.
const ALLOWED_TRANSITIONS = Object.freeze({
  [EXPENSE_STATUS.PENDING]: [EXPENSE_STATUS.APPROVED, EXPENSE_STATUS.REJECTED],
  [EXPENSE_STATUS.APPROVED]: [],
  [EXPENSE_STATUS.REJECTED]: [],
});

const expenseSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [100, 'Title must be at most 100 characters'],
    },
    description: {
      type: String,
      trim: true,
      maxlength: [500, 'Description must be at most 500 characters'],
      default: '',
    },
    // Stored in MINOR units: 2500.50 INR is saved as 250050 (paise).
    amountMinor: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [1, 'Amount must be greater than zero'],
      validate: {
        validator: Number.isInteger,
        message: 'Amount must be a whole number of minor units (e.g. paise or cents)',
      },
    },
    currency: {
      type: String,
      enum: {
        values: CURRENCIES,
        message: 'Currency must be one of: ' + CURRENCIES.join(', '),
      },
      uppercase: true,
      default: 'INR',
    },
    category: {
      type: String,
      required: [true, 'Category is required'],
      enum: {
        values: EXPENSE_CATEGORIES,
        message: 'Category must be one of: ' + EXPENSE_CATEGORIES.join(', '),
      },
    },
    expenseDate: {
      type: Date,
      required: [true, 'Expense date is required'],
      validate: {
        validator: (value) => value <= new Date(),
        message: 'Expense date cannot be in the future',
      },
    },
    status: {
      type: String,
      enum: Object.values(EXPENSE_STATUS),
      default: EXPENSE_STATUS.PENDING,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
    reviewComment: {
      type: String,
      trim: true,
      maxlength: [500, 'Comment must be at most 500 characters'],
      default: '',
    },
  },
  {
    timestamps: true,
    optimisticConcurrency: true,
    toJSON: {
      transform: (doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes match the queries we'll run in Phase 3:
// "my expenses, newest first" and "the manager's pending queue".
expenseSchema.index({ createdBy: 1, createdAt: -1 });
expenseSchema.index({ status: 1, createdAt: -1 });

/**
 * Move this expense to a new status, enforcing every business rule.
 * Throws ApiError on violation. Caller must call .save() afterwards.
 */
expenseSchema.methods.transitionTo = function (newStatus, reviewerId, comment = '') {
  const allowed = ALLOWED_TRANSITIONS[this.status] || [];

  if (!allowed.includes(newStatus)) {
    throw new ApiError(409, `Cannot change expense from ${this.status} to ${newStatus}`);
  }

  // Four-eyes principle: nobody approves their own expense.
  if (String(this.createdBy) === String(reviewerId)) {
    throw new ApiError(403, 'You cannot review your own expense');
  }

  if (newStatus === EXPENSE_STATUS.REJECTED && !String(comment).trim()) {
    throw new ApiError(400, 'A comment is required when rejecting an expense');
  }

  this.status = newStatus;
  this.reviewedBy = reviewerId;
  this.reviewedAt = new Date();
  this.reviewComment = String(comment).trim();
};

module.exports = mongoose.model('Expense', expenseSchema);