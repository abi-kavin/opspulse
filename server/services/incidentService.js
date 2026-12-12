const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');

const describeDuration = (seconds) =>
  seconds < 60 ? `${seconds} seconds` : `${Math.round(seconds / 60)} minutes`;

const openIncident = async (service, result) => {
  // Already open? Then do nothing (no duplicates)
  if (await Incident.exists({ service: service._id, status: 'open' })) return;

  // The incident started at the oldest of the last N failed checks
  const recent = await CheckResult.find({ service: service._id })
    .sort('-checkedAt')
    .limit(service.failureThreshold);
  const startedAt = recent.length ? recent[recent.length - 1].checkedAt : result.checkedAt;

  try {
    await Incident.create({
      service: service._id,
      startedAt,
      detectedAt: result.checkedAt,
      reason: result.error,
    });
  } catch (err) {
    if (err.code !== 11000) throw err; // 11000 = the unique index blocked a duplicate
  }
};

const resolveIncident = async (service, result) => {
  const incident = await Incident.findOne({ service: service._id, status: 'open' });
  if (!incident) return;

  incident.status = 'resolved';
  incident.resolvedAt = result.checkedAt;
  incident.durationSeconds = Math.round((incident.resolvedAt - incident.startedAt) / 1000);
  incident.summary = `${service.name} was down for ${describeDuration(incident.durationSeconds)}. Cause: ${incident.reason}`;
  await incident.save();
};

// Called after every check: updates the service status and opens/closes incidents
const processResult = async (service, result) => {
  let status = service.currentStatus;
  let failures;

  if (result.success) {
    failures = 0;
    status = result.responseTimeMs > service.latencyThresholdMs ? 'degraded' : 'up';
    await resolveIncident(service, result);
  } else {
    failures = service.consecutiveFailures + 1;
    if (failures >= service.failureThreshold) {
      status = 'down';
      await openIncident(service, result);
    }
  }

  await Service.updateOne(
    { _id: service._id },
    { $set: { currentStatus: status, consecutiveFailures: failures, lastCheckedAt: result.checkedAt } }
  );
};

module.exports = { processResult };