// Opt in to rate limiting. Every other test file has it switched off.
// Set BEFORE requiring the app.
process.env.RATE_LIMIT_IN_TESTS = 'true';

const request = require('supertest');
const app = require('../../src/app');
const db = require('../helpers/db');
const { expectErrorShape } = require('../helpers/factories');

beforeAll(() => db.connect(), 60000);
afterAll(() => db.disconnect());

test('the 11th login attempt in the window gets 429 in the standard error shape', async () => {
  const statuses = [];
  let last;

  for (let i = 0; i < 11; i += 1) {
    // eslint-disable-next-line no-await-in-loop
    last = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: 'nobody@example.com', password: 'whatever' });
    statuses.push(last.status);
  }

  expect(statuses.slice(0, 10).every((s) => s === 401)).toBe(true);
  expect(statuses[10]).toBe(429);

  expectErrorShape(last, 429);
  expect(last.body.error.message).toMatch(/too many attempts/i);
  expect(last.body.error.statusCode).toBe(429);
});
