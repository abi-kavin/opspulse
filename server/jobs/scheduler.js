const cron = require('node-cron');
const Service = require('../models/Service');
const { runCheck } = require('../services/checkService');

// IDs of services being checked right now (prevents overlapping checks)
const running = new Set();

const isDue = (service, now) =>
  !service.lastCheckedAt ||
  now - service.lastCheckedAt.getTime() >= service.intervalSeconds * 1000;

const checkOne = async (service) => {
  const id = String(service._id);
  running.add(id);
  try {
    const result = await runCheck(service);
    console.log(
      `[check] ${service.name} -> ${result.success ? 'OK' : 'FAIL'} (${result.responseTimeMs} ms)`
    );
  } catch (err) {
    console.error(`[check] ${service.name} crashed:`, err.message);
  } finally {
    running.delete(id);
  }
};

const tick = async () => {
  try {
    const now = Date.now();
    const services = await Service.find({ isActive: true });

    services
      .filter((s) => isDue(s, now) && !running.has(String(s._id)))
      .forEach((s) => checkOne(s)); // not awaited: one slow site never blocks the others
  } catch (err) {
    console.error('[scheduler] tick failed:', err.message);
  }
};

const startScheduler = () => {
  cron.schedule('*/10 * * * * *', tick); // every 10 seconds
  console.log('Scheduler started (ticks every 10 seconds)');
};

module.exports = { startScheduler };