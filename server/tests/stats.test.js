const mongoose = require('mongoose');
const request = require('supertest');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const { getServiceStats } = require('../services/statsService');
const { app, connect, clearDb, disconnect, registerUser, auth } = require('./helpers');

beforeAll(connect);
beforeEach(clearDb);
afterAll(disconnect);

const minutesAgo = (m) => new Date(Date.now() - m * 60000);

const makeService = () =>
  Service.create({ user: new mongoose.Types.ObjectId(), name: 'Stats API', url: 'https://example.com' });

describe('Stats', () => {
  test('calculates uptime and latency from known checks', async () => {
    const service = await makeService();
    await CheckResult.insertMany([
      { service: service._id, statusCode: 200, responseTimeMs: 100, success: true, checkedAt: minutesAgo(5) },
      { service: service._id, statusCode: 200, responseTimeMs: 200, success: true, checkedAt: minutesAgo(4) },
      { service: service._id, statusCode: 200, responseTimeMs: 300, success: true, checkedAt: minutesAgo(3) },
      { service: service._id, statusCode: null, responseTimeMs: 50, success: false, error: 'ENOTFOUND', checkedAt: minutesAgo(2) },
    ]);

    const stats = await getServiceStats(service, '24h');
    expect(stats.totalChecks).toBe(4);
    expect(stats.uptimePercent).toBe(75);
    expect(stats.avgLatencyMs).toBe(200); // failed checks are not counted in latency
    expect(stats.maxLatencyMs).toBe(300);
  });

  test('returns empty values when there are no checks yet', async () => {
    const service = await makeService();
    const stats = await getServiceStats(service, '24h');
    expect(stats.totalChecks).toBe(0);
    expect(stats.uptimePercent).toBeNull();
    expect(stats.avgLatencyMs).toBeNull();
    expect(stats.incidentCount).toBe(0);
    expect(stats.mttrSeconds).toBeNull();
  });

  test('MTTR is the average duration of resolved incidents only', async () => {
    const service = await makeService();
    const base = { service: service._id, startedAt: minutesAgo(30), detectedAt: minutesAgo(30) };
    await Incident.create({ ...base, status: 'resolved', resolvedAt: minutesAgo(20), durationSeconds: 600 });
    await Incident.create({ ...base, status: 'resolved', resolvedAt: minutesAgo(25), durationSeconds: 300 });
    await Incident.create({ ...base, status: 'open' });

    const stats = await getServiceStats(service, '24h');
    expect(stats.incidentCount).toBe(3);
    expect(stats.mttrSeconds).toBe(450);
  });

  test('the stats endpoint validates the range', async () => {
    const { token } = await registerUser();
    const created = await request(app)
      .post('/api/services')
      .set(auth(token))
      .send({ name: 'Site', url: 'https://example.com' });
    const id = created.body.data._id;

    const bad = await request(app).get(`/api/services/${id}/stats?range=1year`).set(auth(token));
    const good = await request(app).get(`/api/services/${id}/stats?range=7d`).set(auth(token));
    expect(bad.status).toBe(400);
    expect(good.status).toBe(200);
    expect(good.body.data.range).toBe('7d');
  });
});