const request = require('supertest');
const User = require('../models/User');
const { app, connect, clearDb, disconnect, registerUser, auth } = require('./helpers');

beforeAll(connect);
beforeEach(clearDb);
afterAll(disconnect);

const valid = { name: 'Abishek', email: 'abishek@test.com', password: 'password123' };

describe('POST /api/auth/register', () => {
  test('creates a user and returns a token', async () => {
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeDefined();
    expect(res.body.data.user.email).toBe(valid.email);
    expect(res.body.data.user.password).toBeUndefined();
  });

  test('stores a bcrypt hash, never the plain password', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const saved = await User.findOne({ email: valid.email }).select('+password');
    expect(saved.password).not.toBe(valid.password);
    expect(saved.password.startsWith('$2')).toBe(true);
  });

  test('rejects a duplicate email with 409', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app).post('/api/auth/register').send(valid);
    expect(res.status).toBe(409);
  });

  test('treats emails as case-insensitive', async () => {
    await request(app).post('/api/auth/register').send(valid);
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...valid, email: 'ABISHEK@test.com' });
    expect(res.status).toBe(409);
  });

  test('rejects a password shorter than 8 characters with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ ...valid, password: 'short' });
    expect(res.status).toBe(400);
  });

  test('rejects missing fields with 400', async () => {
    const res = await request(app).post('/api/auth/register').send({ email: valid.email });
    expect(res.status).toBe(400);
  });
});

describe('POST /api/auth/login', () => {
  beforeEach(async () => {
    await request(app).post('/api/auth/register').send(valid);
  });

  test('logs in with the right password', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: valid.password });
    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeDefined();
  });

  test('rejects a wrong password with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: valid.email, password: 'wrongpass1' });
    expect(res.status).toBe(401);
  });

  test('rejects an unknown email with 401', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@test.com', password: valid.password });
    expect(res.status).toBe(401);
  });
});

describe('GET /api/auth/me', () => {
  test('rejects a request without a token with 401', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('rejects an invalid token with 401', async () => {
    const res = await request(app).get('/api/auth/me').set(auth('not-a-real-token'));
    expect(res.status).toBe(401);
  });

  test('returns the user when the token is valid', async () => {
    const { token } = await registerUser('me@test.com');
    const res = await request(app).get('/api/auth/me').set(auth(token));
    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('me@test.com');
    expect(res.body.data.password).toBeUndefined();
  });
});