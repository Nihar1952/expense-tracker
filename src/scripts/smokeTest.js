const { connectDB, disconnectDB } = require('../config/db');
const User = require('../models/User');
const Expense = require('../models/Expense');

const PASSWORD = 'Sup3rSecret!';
let failures = 0;

const check = (name, condition) => {
  if (!condition) failures += 1;
  console.log(`${condition ? 'PASS' : 'FAIL'}  ${name}`);
};

// Run something that should fail; return the error (or null if it didn't).
const catchError = async (fn) => {
  try {
    await fn();
    return null;
  } catch (err) {
    return err;
  }
};

const run = async () => {
  await connectDB();
  await User.init(); // make sure the unique index exists before we test it
  await Expense.init();

  const stamp = Date.now();
  const employee = await User.create({
    name: 'Test Employee',
    email: `employee.${stamp}@example.com`,
    password: PASSWORD,
  });
  const manager = await User.create({
    name: 'Test Manager',
    email: `manager.${stamp}@example.com`,
    password: PASSWORD,
    role: 'MANAGER',
  });

  const baseExpense = {
    title: 'Client dinner',
    amountMinor: 250000,
    category: 'MEALS',
    expenseDate: new Date(),
    createdBy: employee._id,
  };

  try {
    console.log('\n--- User model ---');
    const stored = await User.findById(employee._id).select('+password');
    check('password is stored as a bcrypt hash', stored.password !== PASSWORD && stored.password.startsWith('$2'));
    check('password is hidden by default', (await User.findById(employee._id)).password === undefined);
    check('correct password matches', await stored.comparePassword(PASSWORD));
    check('wrong password is rejected', !(await stored.comparePassword('wrong-password')));
    check('role defaults to EMPLOYEE', employee.role === 'EMPLOYEE');

    let err = await catchError(() => User.create({ name: 'Dup', email: employee.email, password: PASSWORD }));
    check('duplicate email is rejected', err && err.code === 11000);

    err = await catchError(() => User.create({ name: 'Weak', email: `weak.${stamp}@example.com`, password: '123' }));
    check('short password is rejected', err && err.name === 'ValidationError');

    err = await catchError(() => User.create({ name: 'Bad', email: `bad.${stamp}@example.com`, password: PASSWORD, role: 'CEO' }));
    check('invalid role is rejected', err && err.name === 'ValidationError');

    console.log('\n--- Expense model ---');
    err = await catchError(() => Expense.create({ ...baseExpense, amountMinor: -500 }));
    check('negative amount is rejected', err && err.name === 'ValidationError');

    err = await catchError(() => Expense.create({ ...baseExpense, amountMinor: 0 }));
    check('zero amount is rejected', err && err.name === 'ValidationError');

    err = await catchError(() => Expense.create({ ...baseExpense, amountMinor: 12.5 }));
    check('fractional minor units are rejected', err && err.name === 'ValidationError');

    err = await catchError(() => Expense.create({ ...baseExpense, category: 'YACHTS' }));
    check('unknown category is rejected', err && err.name === 'ValidationError');

    err = await catchError(() => Expense.create({ ...baseExpense, expenseDate: new Date(Date.now() + 86400000) }));
    check('future expense date is rejected', err && err.name === 'ValidationError');

    const expense = await Expense.create(baseExpense);
    check('new expense starts as PENDING', expense.status === 'PENDING');

    console.log('\n--- Approval workflow ---');
    err = await catchError(() => expense.transitionTo('APPROVED', employee._id));
    check('self-approval is blocked (403)', err && err.statusCode === 403);

    err = await catchError(() => expense.transitionTo('REJECTED', manager._id, ''));
    check('rejection without comment is blocked (400)', err && err.statusCode === 400);

    expense.transitionTo('APPROVED', manager._id, 'Looks fine');
    await expense.save();
    check('manager can approve', expense.status === 'APPROVED');
    check('reviewer and timestamp are recorded', String(expense.reviewedBy) === String(manager._id) && expense.reviewedAt instanceof Date);

    err = await catchError(() => expense.transitionTo('REJECTED', manager._id, 'Changed my mind'));
    check('APPROVED cannot move to REJECTED (409)', err && err.statusCode === 409);
  } finally {
    await Expense.deleteMany({ createdBy: employee._id });
    await User.deleteMany({ _id: { $in: [employee._id, manager._id] } });
    await disconnectDB();
  }

  console.log(failures === 0 ? '\nAll checks passed.' : `\n${failures} check(s) FAILED.`);
  process.exit(failures === 0 ? 0 : 1);
};

run().catch((err) => {
  console.error('Smoke test crashed:', err);
  process.exit(1);
});