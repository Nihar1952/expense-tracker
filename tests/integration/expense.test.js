const request = require('supertest');
const mongoose = require('mongoose');
const app = require('../../src/app');
const db = require('../helpers/db');
const Expense = require('../../src/models/Expense');
const {
  createUser,
  authHeader,
  validExpense,
  createExpenseFor,
  expectErrorShape,
} = require('../helpers/factories');

const API = '/api/v1/expenses';

let alice; // employee
let bob; // another employee
let maria; // manager

beforeAll(() => db.connect(), 60000);
afterAll(() => db.disconnect());
beforeEach(async () => {
  alice = await createUser();
  bob = await createUser();
  maria = await createUser('MANAGER');
});
afterEach(() => db.clear());

const createViaApi = async (user, overrides = {}) => {
  const res = await request(app).post(API).set(authHeader(user)).send(validExpense(overrides));
  expect(res.status).toBe(201);
  return res.body.data;
};

const review = (id, user, body) =>
  request(app).patch(`${API}/${id}/review`).set(authHeader(user)).send(body);

describe('POST /expenses', () => {
  test('creates a PENDING expense stored as integer minor units (201)', async () => {
    const res = await request(app).post(API).set(authHeader(alice)).send(validExpense());

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.amountMinor).toBe(25050);
    expect(res.body.data.amount).toBe('250.50');
    expect(res.body.data.status).toBe('PENDING');
    expect(res.body.data.createdBy).toEqual({
      id: String(alice._id),
      name: alice.name,
      email: alice.email,
    });
    expect(res.body.data.createdBy.password).toBeUndefined();
  });

  test.each([[-50], [0], [10.999], [{ $gt: 0 }], ['abc']])(
    'rejects amount %p (400)',
    async (amount) => {
      const res = await request(app)
        .post(API)
        .set(authHeader(alice))
        .send(validExpense({ amount }));

      expectErrorShape(res, 400);
      expect(await Expense.countDocuments()).toBe(0);
    }
  );

  test('blocks mass assignment of status and createdBy (400)', async () => {
    const withStatus = await request(app)
      .post(API)
      .set(authHeader(alice))
      .send(validExpense({ status: 'APPROVED' }));
    const withOwner = await request(app)
      .post(API)
      .set(authHeader(alice))
      .send(validExpense({ createdBy: String(bob._id) }));

    expectErrorShape(withStatus, 400);
    expectErrorShape(withOwner, 400);
  });

  test('rejects a future expense date (400)', async () => {
    const nextYear = new Date(Date.now() + 365 * 24 * 3600 * 1000).toISOString().slice(0, 10);
    const res = await request(app)
      .post(API)
      .set(authHeader(alice))
      .send(validExpense({ expenseDate: nextYear }));

    expectErrorShape(res, 400);
  });

  test('reports every validation problem at once (400)', async () => {
    const res = await request(app).post(API).set(authHeader(alice)).send({});

    expectErrorShape(res, 400);
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(4);
  });

  test('rejects malformed JSON with a clean 400', async () => {
    const res = await request(app)
      .post(API)
      .set(authHeader(alice))
      .set('Content-Type', 'application/json')
      .send('{"title": "broken"');

    expectErrorShape(res, 400);
  });

  test('401 without a token', async () => {
    expectErrorShape(await request(app).post(API).send(validExpense()), 401);
  });
});

describe('GET /expenses (list, scoping, pagination)', () => {
  test('an employee sees only their own expenses', async () => {
    await createExpenseFor(alice);
    await createExpenseFor(alice);
    await createExpenseFor(bob);

    const res = await request(app).get(API).set(authHeader(alice));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    expect(res.body.data.every((e) => e.createdBy.id === String(alice._id))).toBe(true);
  });

  test('a manager sees everyone’s expenses', async () => {
    await createExpenseFor(alice);
    await createExpenseFor(bob);

    const res = await request(app).get(API).set(authHeader(maria));

    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
  });

  test('paginates and reports accurate meta', async () => {
    for (let i = 0; i < 5; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      await createExpenseFor(alice);
    }

    const page1 = await request(app).get(`${API}?limit=2&page=1`).set(authHeader(alice));
    const page3 = await request(app).get(`${API}?limit=2&page=3`).set(authHeader(alice));

    expect(page1.body.data).toHaveLength(2);
    expect(page1.body.meta).toMatchObject({ page: 1, limit: 2, total: 5, totalPages: 3 });
    expect(page3.body.data).toHaveLength(1);
  });

  test('filters by status', async () => {
    await createExpenseFor(alice);
    await createExpenseFor(alice, { status: 'APPROVED' });

    const res = await request(app).get(`${API}?status=APPROVED`).set(authHeader(alice));

    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('APPROVED');
  });

  test('blocks limit above 100 (400) but allows exactly 100', async () => {
    const tooBig = await request(app).get(`${API}?limit=101`).set(authHeader(alice));
    const huge = await request(app).get(`${API}?limit=5000`).set(authHeader(alice));
    const allowed = await request(app).get(`${API}?limit=100`).set(authHeader(alice));

    expectErrorShape(tooBig, 400);
    expectErrorShape(huge, 400);
    expect(allowed.status).toBe(200);
  });
});

describe('GET /expenses/:id (ownership, IDOR)', () => {
  test('the owner can read it; a manager can read any', async () => {
    const expense = await createExpenseFor(alice);

    expect((await request(app).get(`${API}/${expense._id}`).set(authHeader(alice))).status).toBe(200);
    expect((await request(app).get(`${API}/${expense._id}`).set(authHeader(maria))).status).toBe(200);
  });

  test('another employee gets 404, not 403 (no existence leak)', async () => {
    const expense = await createExpenseFor(alice);
    const res = await request(app).get(`${API}/${expense._id}`).set(authHeader(bob));

    expectErrorShape(res, 404);
  });

  test('400 for a malformed id, 404 for a well-formed unknown id', async () => {
    const malformed = await request(app).get(`${API}/abc123`).set(authHeader(alice));
    const unknown = await request(app)
      .get(`${API}/${new mongoose.Types.ObjectId()}`)
      .set(authHeader(alice));

    expectErrorShape(malformed, 400);
    expectErrorShape(unknown, 404);
  });
});

describe('PATCH /expenses/:id (owner only, PENDING only)', () => {
  test('the owner can edit a pending expense (200)', async () => {
    const created = await createViaApi(alice);
    const res = await request(app)
      .patch(`${API}/${created.id}`)
      .set(authHeader(alice))
      .send({ title: 'Team lunch', amount: 99.99 });

    expect(res.status).toBe(200);
    expect(res.body.data.title).toBe('Team lunch');
    expect(res.body.data.amountMinor).toBe(9999);
  });

  test('another employee, and even a manager, get 404', async () => {
    const created = await createViaApi(alice);

    const asBob = await request(app)
      .patch(`${API}/${created.id}`)
      .set(authHeader(bob))
      .send({ title: 'Hijacked' });
    const asManager = await request(app)
      .patch(`${API}/${created.id}`)
      .set(authHeader(maria))
      .send({ title: 'Hijacked' });

    expectErrorShape(asBob, 404);
    expectErrorShape(asManager, 404);
  });

  test('409 once the expense has been reviewed', async () => {
    const created = await createViaApi(alice);
    expect((await review(created.id, maria, { decision: 'APPROVED' })).status).toBe(200);

    const res = await request(app)
      .patch(`${API}/${created.id}`)
      .set(authHeader(alice))
      .send({ title: 'Too late' });

    expectErrorShape(res, 409);
  });

  test('rejects an empty body and protected fields (400)', async () => {
    const created = await createViaApi(alice);

    const empty = await request(app).patch(`${API}/${created.id}`).set(authHeader(alice)).send({});
    const protectedField = await request(app)
      .patch(`${API}/${created.id}`)
      .set(authHeader(alice))
      .send({ status: 'APPROVED' });

    expectErrorShape(empty, 400);
    expectErrorShape(protectedField, 400);
  });
});

describe('PATCH /expenses/:id/review (manager only)', () => {
  test('an employee cannot review (403), even with an invalid body', async () => {
    const created = await createViaApi(alice);

    const valid = await review(created.id, alice, { decision: 'APPROVED' });
    const invalid = await review(created.id, bob, {});

    expectErrorShape(valid, 403);
    expectErrorShape(invalid, 403); // authorization runs before validation
  });

  test('a manager can approve, and audit fields are recorded (200)', async () => {
    const created = await createViaApi(alice);
    const res = await review(created.id, maria, { decision: 'APPROVED', comment: 'Looks good' });

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe('APPROVED');
    expect(res.body.data.reviewedBy).toEqual({
      id: String(maria._id),
      name: maria.name,
      email: maria.email,
    });
    expect(res.body.data.reviewedBy.password).toBeUndefined();
    expect(res.body.data.reviewedAt).toBeTruthy();
    expect(res.body.data.reviewComment).toBe('Looks good');
  });

  test('rejection requires a comment (400) and leaves the expense PENDING', async () => {
    const created = await createViaApi(alice);

    const missing = await review(created.id, maria, { decision: 'REJECTED' });
    const blank = await review(created.id, maria, { decision: 'REJECTED', comment: '   ' });

    expectErrorShape(missing, 400);
    expectErrorShape(blank, 400);
    expect((await Expense.findById(created.id)).status).toBe('PENDING');

    const withComment = await review(created.id, maria, {
      decision: 'REJECTED',
      comment: 'No receipt attached',
    });
    expect(withComment.status).toBe(200);
    expect(withComment.body.data.status).toBe('REJECTED');
  });

  test('a reviewed expense cannot be reviewed again (409)', async () => {
    const created = await createViaApi(alice);
    expect((await review(created.id, maria, { decision: 'APPROVED' })).status).toBe(200);

    const again = await review(created.id, maria, { decision: 'APPROVED' });
    const flip = await review(created.id, maria, { decision: 'REJECTED', comment: 'Changed my mind' });

    expectErrorShape(again, 409);
    expectErrorShape(flip, 409);
    expect((await Expense.findById(created.id)).status).toBe('APPROVED');
  });

  test('four-eyes rule: a manager cannot approve their own expense (403)', async () => {
    const own = await createViaApi(maria);
    const res = await review(own.id, maria, { decision: 'APPROVED' });

    expectErrorShape(res, 403);
    expect((await Expense.findById(own.id)).status).toBe('PENDING');
  });

  test('rejects an invalid decision value (400) and an unknown expense (404)', async () => {
    const created = await createViaApi(alice);

    const badDecision = await review(created.id, maria, { decision: 'PENDING' });
    const unknown = await review(new mongoose.Types.ObjectId(), maria, { decision: 'APPROVED' });

    expectErrorShape(badDecision, 400);
    expectErrorShape(unknown, 404);
  });
});
