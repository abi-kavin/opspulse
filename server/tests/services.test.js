const mongoose = require('mongoose');
const request = require('supertest');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const { app, connect, clearDb, disconnect, registerUser, auth } = require('./helpers');

beforeAll(connect);
beforeEach(clearDb);
afterAll(disconnect);

const createService = (token, body = {}) =>
  request(app)
    .post('/api/services')
    .set(auth(token))
    .send({ name: 'Google', url: 'https://www.google.com', ...body });

describe('Service API', () => {
  test('requires a token', async () => {
    const res = await request(app).get('/api/services');
    expect(res.status).toBe(401);
  });

  test('creates a service with sensible defaults', async () => {
    const { token } = await registerUser();
    const res = await createService(token);
    expect(res.status).toBe(201);
    expect(res.body.data.method).toBe('GET');
    expect(res.body.data.intervalSeconds).toBe(60);
    expect(res.body.data.expectedStatus).toBe(200);
    expect(res.body.data.failureThreshold).toBe(3);
    expect(res.body.data.currentStatus).toBe('unknown');
  });

  test('rejects an invalid URL with 400', async () => {
    const { token } = await registerUser();
    const res = await createService(token, { url: 'not-a-url' });
    expect(res.status).toBe(400);
    expect(res.body.errors[0]).toMatch(/valid http or https/);
  });

  test('rejects a non-http URL with 400', async () => {
    const { token } = await registerUser();
    const res = await createService(token, { url: 'ftp://example.com' });
    expect(res.status).toBe(400);
  });

  test('rejects an interval below 30 seconds with 400', async () => {
    const { token } = await registerUser();
    const res = await createService(token, { intervalSeconds: 5 });
    expect(res.status).toBe(400);
  });

  test('ignores fields the user must not set', async () => {
    const { token, user } = await registerUser();
    const res = await createService(token, {
      currentStatus: 'down',
      consecutiveFailures: 99,
      user: '000000000000000000000000',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.currentStatus).toBe('unknown');
    expect(res.body.data.consecutiveFailures).toBe(0);
    expect(res.body.data.user).toBe(user.id);
  });

  test('a user only sees their own services', async () => {
    const a = await registerUser('a@test.com');
    const b = await registerUser('b@test.com');
    await createService(a.token);

    const listA = await request(app).get('/api/services').set(auth(a.token));
    const listB = await request(app).get('/api/services').set(auth(b.token));
    expect(listA.body.count).toBe(1);
    expect(listB.body.count).toBe(0);
  });

  test("another user cannot read, update or delete someone else's service", async () => {
    const a = await registerUser('a@test.com');
    const b = await registerUser('b@test.com');
    const created = await createService(a.token);
    const id = created.body.data._id;

    const get = await request(app).get(`/api/services/${id}`).set(auth(b.token));
    const put = await request(app).put(`/api/services/${id}`).set(auth(b.token)).send({ name: 'Hacked' });
    const del = await request(app).delete(`/api/services/${id}`).set(auth(b.token));
    expect(get.status).toBe(404);
    expect(put.status).toBe(404);
    expect(del.status).toBe(404);

    const stillThere = await request(app).get(`/api/services/${id}`).set(auth(a.token));
    expect(stillThere.status).toBe(200);
    expect(stillThere.body.data.name).toBe('Google');
  });

  test('returns 404 for a malformed id', async () => {
    const { token } = await registerUser();
    const res = await request(app).get('/api/services/not-an-id').set(auth(token));
    expect(res.status).toBe(404);
  });

  test('pausing a service sets its status to paused', async () => {
    const { token } = await registerUser();
    const created = await createService(token);
    const res = await request(app)
      .put(`/api/services/${created.body.data._id}`)
      .set(auth(token))
      .send({ isActive: false });
    expect(res.status).toBe(200);
    expect(res.body.data.currentStatus).toBe('paused');
  });

  test('deleting a service also deletes its checks and incidents', async () => {
    const { token } = await registerUser();
    const created = await createService(token);
    const id = created.body.data._id;
    const serviceId = new mongoose.Types.ObjectId(id);

    await CheckResult.create({ service: serviceId, statusCode: 200, responseTimeMs: 100, success: true });
    await Incident.create({ service: serviceId, startedAt: new Date(), detectedAt: new Date() });

    const res = await request(app).delete(`/api/services/${id}`).set(auth(token));
    expect(res.status).toBe(200);
    expect(await CheckResult.countDocuments({ service: serviceId })).toBe(0);
    expect(await Incident.countDocuments({ service: serviceId })).toBe(0);
  });
});