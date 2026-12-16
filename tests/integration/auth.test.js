const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../../src/app');
const db = require('../helpers/db');
const User = require('../../src/models/User');
const { signToken } = require('../../src/utils/token');
const { PASSWORD, createUser, authHeader, expectErrorShape } = require('../helpers/factories');

const API = '/api/v1/auth';

beforeAll(() => db.connect(), 60000);
afterEach(() => db.clear());
afterAll(() => db.disconnect());

describe('POST /auth/register', () => {
  const body = { name: 'New Person', email: 'new@example.com', password: PASSWORD };

  test('creates an EMPLOYEE (201) and never leaks the password', async () => {
    const res = await request(app).post(`${API}/register`).send(body);

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.user.email).toBe(body.email);
    expect(res.body.data.user.role).toBe('EMPLOYEE');
    expect(res.body.data.user.password).toBeUndefined();
    expect(JSON.stringify(res.body)).not.toContain(PASSWORD);
  });

  test('stores a bcrypt hash, not the plaintext password', async () => {
    await request(app).post(`${API}/register`).send(body);
    const stored = await User.findOne({ email: body.email }).select('+password');

    expect(stored.password).not.toBe(PASSWORD);
    expect(stored.password.startsWith('$2')).toBe(true);
  });

  test('blocks privilege escalation via a "role" field (400)', async () => {
    const res = await request(app).post(`${API}/register`).send({ ...body, role: 'MANAGER' });

    expectErrorShape(res, 400);
    expect(await User.countDocuments()).toBe(0);
  });

  test('rejects a duplicate email (409)', async () => {
    await createUser('EMPLOYEE', { email: body.email });
    const res = await request(app).post(`${API}/register`).send(body);

    expectErrorShape(res, 409);
  });

  test('rejects a 5-character password (400)', async () => {
    const res = await request(app).post(`${API}/register`).send({ ...body, password: '12345' });

    expectErrorShape(res, 400);
    expect(await User.countDocuments()).toBe(0);
  });
});

describe('POST /auth/login', () => {
  test('returns 200 and a token for correct credentials', async () => {
    const user = await createUser();
    const res = await request(app)
      .post(`${API}/login`)
      .send({ email: user.email, password: PASSWORD });

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(typeof res.body.data.token).toBe('string');
    expect(res.body.data.tokenType).toBe('Bearer');
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('wrong password and unknown email give the identical 401 message', async () => {
    const user = await createUser();

    const wrongPassword = await request(app)
      .post(`${API}/login`)
      .send({ email: user.email, password: 'WrongPassword1' });
    const unknownEmail = await request(app)
      .post(`${API}/login`)
      .send({ email: 'ghost@example.com', password: 'WrongPassword1' });

    expectErrorShape(wrongPassword, 401);
    expectErrorShape(unknownEmail, 401);
    expect(wrongPassword.body.error.message).toBe(unknownEmail.body.error.message);
  });

  test('rejects a deactivated account with the same 401', async () => {
    const user = await createUser('EMPLOYEE', { isActive: false });
    const res = await request(app)
      .post(`${API}/login`)
      .send({ email: user.email, password: PASSWORD });

    expectErrorShape(res, 401);
    expect(res.body.error.message).toBe('Invalid email or password');
  });

  test('rejects a NoSQL injection payload {"$gt": ""} (400)', async () => {
    await createUser();
    const res = await request(app)
      .post(`${API}/login`)
      .send({ email: { $gt: '' }, password: 'x' });

    expectErrorShape(res, 400);
  });
});

describe('GET /auth/me and token handling', () => {
  test('200 with a valid token', async () => {
    const user = await createUser();
    const res = await request(app).get(`${API}/me`).set(authHeader(user));

    expect(res.status).toBe(200);
    expect(res.body.data.user.email).toBe(user.email);
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('401 without a token', async () => {
    const res = await request(app).get(`${API}/me`);
    expectErrorShape(res, 401);
  });

  test('401 when only the old x-user-id header is sent (backdoor is gone)', async () => {
    const user = await createUser();
    const res = await request(app).get(`${API}/me`).set('x-user-id', String(user._id));

    expectErrorShape(res, 401);
  });

  test('401 for a tampered JWT signature', async () => {
    const user = await createUser();
    const [header, payload, signature] = signToken(user).split('.');
    const flipped = signature[10] === 'A' ? 'B' : 'A';
    const tampered = [header, payload, `${signature.slice(0, 10)}${flipped}${signature.slice(11)}`].join('.');

    const res = await request(app).get(`${API}/me`).set('Authorization', `Bearer ${tampered}`);

    expectErrorShape(res, 401);
    expect(res.body.error.message).toBe('Invalid token');
  });

  test('401 for a token signed with a different secret', async () => {
    const user = await createUser();
    const forged = jwt.sign({}, 'some-other-secret-that-is-long-enough-123456', {
      subject: String(user._id),
      expiresIn: '1h',
      algorithm: 'HS256',
      issuer: 'expense-ledger-api',
    });

    const res = await request(app).get(`${API}/me`).set('Authorization', `Bearer ${forged}`);

    expectErrorShape(res, 401);
  });

  test('401 "Token expired" for an expired JWT', async () => {
    const user = await createUser();
    const expired = jwt.sign(
      { exp: Math.floor(Date.now() / 1000) - 60 }, // expired a minute ago
      process.env.JWT_SECRET,
      { subject: String(user._id), algorithm: 'HS256', issuer: 'expense-ledger-api' }
    );

    const res = await request(app).get(`${API}/me`).set('Authorization', `Bearer ${expired}`);

    expectErrorShape(res, 401);
    expect(res.body.error.message).toBe('Token expired');
  });

  test('a valid token stops working once the user is deactivated', async () => {
    const user = await createUser();
    const headers = authHeader(user);

    expect((await request(app).get(`${API}/me`).set(headers)).status).toBe(200);

    await User.updateOne({ _id: user._id }, { isActive: false });

    expectErrorShape(await request(app).get(`${API}/me`).set(headers), 401);
  });
});
