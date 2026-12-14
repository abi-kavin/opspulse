const mongoose = require('mongoose');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');
const { processResult } = require('../services/incidentService');
const { connect, clearDb, disconnect } = require('./helpers');

beforeAll(connect);
beforeEach(clearDb);
afterAll(disconnect);

const T0 = Date.now() - 60 * 60 * 1000; // one hour ago

const makeService = (overrides = {}) =>
  Service.create({
    user: new mongoose.Types.ObjectId(),
    name: 'Test API',
    url: 'https://example.com',
    ...overrides,
  });

// Simulates one health check, the same way the scheduler does
const record = async (service, success, offsetSeconds, responseTimeMs = 100) => {
  const fresh = await Service.findById(service._id);
  const result = await CheckResult.create({
    service: service._id,
    statusCode: success ? 200 : null,
    responseTimeMs,
    success,
    error: success ? null : 'ENOTFOUND',
    checkedAt: new Date(T0 + offsetSeconds * 1000),
  });
  await processResult(fresh, result);
  return Service.findById(service._id);
};

describe('Incident logic', () => {
  test('a successful check marks the service up', async () => {
    const service = await makeService();
    const after = await record(service, true, 0);
    expect(after.currentStatus).toBe('up');
    expect(after.consecutiveFailures).toBe(0);
  });

  test('two failures do not open an incident', async () => {
    const service = await makeService();
    await record(service, false, 0);
    const after = await record(service, false, 30);
    expect(await Incident.countDocuments({ service: service._id })).toBe(0);
    expect(after.consecutiveFailures).toBe(2);
    expect(after.currentStatus).not.toBe('down');
  });

  test('the third failure in a row opens exactly one incident and marks the service down', async () => {
    const service = await makeService();
    await record(service, false, 0);
    await record(service, false, 30);
    const after = await record(service, false, 60);

    const incidents = await Incident.find({ service: service._id });
    expect(incidents).toHaveLength(1);
    expect(incidents[0].status).toBe('open');
    expect(incidents[0].reason).toBe('ENOTFOUND');
    expect(incidents[0].startedAt.getTime()).toBe(T0);
    expect(after.currentStatus).toBe('down');
  });

  test('more failures do not create a duplicate incident', async () => {
    const service = await makeService();
    for (let i = 0; i < 6; i += 1) {
      await record(service, false, i * 30);
    }
    expect(await Incident.countDocuments({ service: service._id })).toBe(1);
  });

  test('recovery resolves the incident and records the duration', async () => {
    const service = await makeService();
    await record(service, false, 0);
    await record(service, false, 30);
    await record(service, false, 60);
    const after = await record(service, true, 120);

    const incident = await Incident.findOne({ service: service._id });
    expect(incident.status).toBe('resolved');
    expect(incident.durationSeconds).toBe(120);
    expect(incident.summary).toContain('2 minutes');
    expect(after.currentStatus).toBe('up');
    expect(after.consecutiveFailures).toBe(0);
  });

  test('failures that are not consecutive never open an incident', async () => {
    const service = await makeService();
    await record(service, false, 0);
    await record(service, false, 30);
    await record(service, true, 60);
    await record(service, false, 90);
    await record(service, false, 120);
    expect(await Incident.countDocuments({ service: service._id })).toBe(0);
  });

  test('the failure threshold is configurable per service', async () => {
    const service = await makeService({ failureThreshold: 2 });
    await record(service, false, 0);
    await record(service, false, 30);
    expect(await Incident.countDocuments({ service: service._id, status: 'open' })).toBe(1);
  });

  test('a slow but successful check marks the service degraded', async () => {
    const service = await makeService();
    const slow = await record(service, true, 0, 5000);
    expect(slow.currentStatus).toBe('degraded');
    const fast = await record(service, true, 30, 100);
    expect(fast.currentStatus).toBe('up');
  });

  test('the database refuses a second open incident for the same service', async () => {
    const service = await makeService();
    const base = { service: service._id, startedAt: new Date(), detectedAt: new Date() };

    await Incident.create({ ...base, status: 'open' });
    await expect(Incident.create({ ...base, status: 'open' })).rejects.toMatchObject({ code: 11000 });

    // Resolved incidents are history, so they may repeat
    await Incident.create({ ...base, status: 'resolved' });
    await Incident.create({ ...base, status: 'resolved' });
    expect(await Incident.countDocuments({ service: service._id })).toBe(3);
  });
});