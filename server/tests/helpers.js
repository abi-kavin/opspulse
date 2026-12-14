const os = require('os');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');

const assertTestDb = () => {
  if (!mongoose.connection.name || !mongoose.connection.name.endsWith('_test')) {
    throw new Error(`Refusing to touch database "${mongoose.connection.name}"`);
  }
};

const connect = async () => {
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 5000,
    // Workaround for a MongoDB driver 7.6+ bug that only happens inside Jest
    runtimeAdapters: { os },
  });
  assertTestDb();
  // Build the indexes, including the unique "one open incident" rule
  await Promise.all(Object.values(mongoose.models).map((m) => m.syncIndexes()));
};

const clearDb = async () => {
  assertTestDb();
  await Promise.all(Object.values(mongoose.models).map((m) => m.deleteMany({})));
};

const disconnect = async () => {
  if (mongoose.connection.readyState === 0) return; // never connected, nothing to clean up
  assertTestDb();
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};

const registerUser = async (email = 'user@test.com') => {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ name: 'Test User', email, password: 'password123' });
  return { token: res.body.data.token, user: res.body.data.user };
};

const auth = (token) => ({ Authorization: `Bearer ${token}` });

module.exports = { app, connect, clearDb, disconnect, registerUser, auth };