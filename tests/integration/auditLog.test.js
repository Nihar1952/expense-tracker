const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const AuditLog = require('../../src/models/AuditLog');
const {
  createUser,
  authHeader,
  createExpenseFor,
  expectErrorShape,
} = require('../helpers/factories');

const EXPENSES_API = '/api/v1/expenses';
const AUDIT_API = '/api/v1/audit-logs';

let alice;
let maria;

beforeAll(() => db.connect(), 60000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  alice = await createUser();
  maria = await createUser('MANAGER');
});
afterEach(() => db.clear());

const review = (id, user, body) =>
  request(app).patch(`${EXPENSES_API}/${id}/review`).set(authHeader(user)).send(body);

describe('Audit log creation on expense review', () => {
  test('starts with zero audit logs (teardown clears AuditLog between tests)', async () => {
    expect(await AuditLog.countDocuments()).toBe(0);
  });

  test('approve creates an audit log with exact fields and preserves review response shape', async () => {
    const expense = await createExpenseFor(alice);
    const res = await review(expense._id, maria, { decision: 'APPROVED', comment: 'Looks good' });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('APPROVED');

    const logs = await AuditLog.find().lean();
    expect(logs).toHaveLength(1);
    expect(String(logs[0].expense)).toBe(String(expense._id));
    expect(String(logs[0].performedBy)).toBe(String(maria._id));
    expect(logs[0].action).toBe('APPROVED');
    expect(logs[0].previousStatus).toBe('PENDING');
    expect(logs[0].newStatus).toBe('APPROVED');
    expect(logs[0].comment).toBe('Looks good');
    expect(logs[0].createdAt).toBeInstanceOf(Date);
    expect(logs[0].updatedAt).toBeUndefined();
  });

  test('reject creates an audit log with comment', async () => {
    const expense = await createExpenseFor(alice);
    const res = await review(expense._id, maria, {
      decision: 'REJECTED',
      comment: 'Missing receipt',
    });

    expect(res.status).toBe(200);

    const logs = await AuditLog.find().lean();
    expect(logs).toHaveLength(1);
    expect(String(logs[0].expense)).toBe(String(expense._id));
    expect(String(logs[0].performedBy)).toBe(String(maria._id));
    expect(logs[0].action).toBe('REJECTED');
    expect(logs[0].previousStatus).toBe('PENDING');
    expect(logs[0].newStatus).toBe('REJECTED');
    expect(logs[0].comment).toBe('Missing receipt');
  });

  test('failed reviews (400 missing comment, 403 four-eyes, 409 already reviewed) create no audit log', async () => {
    const exp1 = await createExpenseFor(alice);
    const exp2 = await createExpenseFor(maria);

    const missingComment = await review(exp1._id, maria, { decision: 'REJECTED' });
    expectErrorShape(missingComment, 400);

    const fourEyes = await review(exp2._id, maria, { decision: 'APPROVED' });
    expectErrorShape(fourEyes, 403);

    expect(await AuditLog.countDocuments()).toBe(0);

    // One valid approval creates 1 log; a duplicate review (409) must not add a second.
    expect((await review(exp1._id, maria, { decision: 'APPROVED' })).status).toBe(200);
    const alreadyReviewed = await review(exp1._id, maria, {
      decision: 'REJECTED',
      comment: 'Too late',
    });
    expectErrorShape(alreadyReviewed, 409);

    expect(await AuditLog.countDocuments()).toBe(1);
  });
});

describe('GET /api/v1/audit-logs', () => {
  test('enforces 401 for unauthenticated callers and 403 for employees', async () => {
    const unauth = await request(app).get(AUDIT_API);
    const employee = await request(app).get(AUDIT_API).set(authHeader(alice));

    expectErrorShape(unauth, 401);
    expectErrorShape(employee, 403);
  });

  test('allows manager to read newest-first logs with pagination and serialization', async () => {
    const exp1 = await createExpenseFor(alice);
    const exp2 = await createExpenseFor(alice);
    const exp3 = await createExpenseFor(alice);

    await review(exp1._id, maria, { decision: 'APPROVED', comment: 'First' });
    await review(exp2._id, maria, { decision: 'REJECTED', comment: 'Second' });
    await review(exp3._id, maria, { decision: 'APPROVED', comment: 'Third' });

    const page1 = await request(app).get(`${AUDIT_API}?page=1&limit=2`).set(authHeader(maria));
    const page2 = await request(app).get(`${AUDIT_API}?page=2&limit=2`).set(authHeader(maria));

    expect(page1.status).toBe(200);
    expect(page1.body.success).toBe(true);
    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toEqual({ page: 1, limit: 2, total: 3, totalPages: 2 });

    expect(page1.body.data[0].comment).toBe('Third');
    expect(page1.body.data[1].comment).toBe('Second');
    expect(page1.body.data[0].id).toBeTruthy();
    expect(page1.body.data[0]._id).toBeUndefined();
    expect(page1.body.data[0].__v).toBeUndefined();

    expect(page2.status).toBe(200);
    expect(page2.body.data).toHaveLength(1);
    expect(page2.body.data[0].comment).toBe('First');
  });

  test('supports filtering by expenseId and action, and rejects invalid query params', async () => {
    const exp1 = await createExpenseFor(alice);
    const exp2 = await createExpenseFor(alice);

    await review(exp1._id, maria, { decision: 'APPROVED', comment: 'OK' });
    await review(exp2._id, maria, { decision: 'REJECTED', comment: 'No receipt' });

    const byExpense = await request(app)
      .get(`${AUDIT_API}?expenseId=${exp2._id}`)
      .set(authHeader(maria));
    expect(byExpense.status).toBe(200);
    expect(byExpense.body.data).toHaveLength(1);
    expect(String(byExpense.body.data[0].expense)).toBe(String(exp2._id));
    expect(byExpense.body.data[0].action).toBe('REJECTED');

    const byAction = await request(app)
      .get(`${AUDIT_API}?action=APPROVED`)
      .set(authHeader(maria));
    expect(byAction.status).toBe(200);
    expect(byAction.body.data).toHaveLength(1);
    expect(String(byAction.body.data[0].expense)).toBe(String(exp1._id));

    const badExpenseId = await request(app)
      .get(`${AUDIT_API}?expenseId=not-an-id`)
      .set(authHeader(maria));
    const badAction = await request(app)
      .get(`${AUDIT_API}?action=PENDING`)
      .set(authHeader(maria));
    expectErrorShape(badExpenseId, 400);
    expectErrorShape(badAction, 400);
  });
});
