const request = require('supertest');
const Service = require('../models/Service');
const { app, connect, clearDb, disconnect, registerUser, auth } = require('./helpers');

beforeAll(connect);
beforeEach(clearDb);
afterAll(disconnect);

const addService = (token, body) =>
  request(app).post('/api/services').set(auth(token)).send(body);

describe('Public status API', () => {
  test('works without logging in and exposes only safe fields', async () => {
    const { token } = await registerUser();
    await addService(token, { name: 'Website', url: 'https://secret-host.example.com/health' });

    const res = await request(app).get('/api/public/status');
    expect(res.status).toBe(200);
    expect(res.body.data.services).toHaveLength(1);
    expect(res.body.data.services[0].name).toBe('Website');

    const text = JSON.stringify(res.body);
    expect(text).not.toContain('secret-host');
    expect(text).not.toContain('_id');
    expect(text).not.toContain('"user"');
  });

  test('hides services that are not public', async () => {
    const { token } = await registerUser();
    await addService(token, { name: 'Visible', url: 'https://example.com' });
    await addService(token, { name: 'Hidden', url: 'https://example.org', isPublic: false });

    const res = await request(app).get('/api/public/status');
    const names = res.body.data.services.map((s) => s.name);
    expect(names).toEqual(['Visible']);
  });

  test('overall status is operational when nothing is down', async () => {
    const { token } = await registerUser();
    await addService(token, { name: 'Website', url: 'https://example.com' });
    const res = await request(app).get('/api/public/status');
    expect(res.body.data.overall).toBe('operational');
  });

  test('overall status is outage when a service is down', async () => {
    const { token } = await registerUser();
    await addService(token, { name: 'Website', url: 'https://example.com' });
    await Service.updateMany({}, { currentStatus: 'down' });

    const res = await request(app).get('/api/public/status');
    expect(res.body.data.overall).toBe('outage');
    expect(res.body.data.services[0].status).toBe('down');
  });
});