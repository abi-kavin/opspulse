const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');

const RANGES = { '24h': 24, '7d': 24 * 7, '30d': 24 * 30 }; // hours

const round2 = (n) => Math.round(n * 100) / 100;

// Uptime and latency for a list of service ids since a given time
const checkStats = async (serviceIds, since) => {
  const [agg] = await CheckResult.aggregate([
    { $match: { service: { $in: serviceIds }, checkedAt: { $gte: since } } },
    {
      $group: {
        _id: null,
        total: { $sum: 1 },
        successful: { $sum: { $cond: ['$success', 1, 0] } },
        avgLatencyMs: { $avg: { $cond: ['$success', '$responseTimeMs', null] } },
        maxLatencyMs: { $max: { $cond: ['$success', '$responseTimeMs', null] } },
      },
    },
  ]);

  if (!agg) {
    return { totalChecks: 0, uptimePercent: null, avgLatencyMs: null, maxLatencyMs: null };
  }
  return {
    totalChecks: agg.total,
    uptimePercent: round2((agg.successful / agg.total) * 100),
    avgLatencyMs: agg.avgLatencyMs === null ? null : Math.round(agg.avgLatencyMs),
    maxLatencyMs: agg.maxLatencyMs,
  };
};

// Average time to recovery (seconds) of resolved incidents
const mttrSeconds = async (match) => {
  const [agg] = await Incident.aggregate([
    { $match: { ...match, status: 'resolved' } },
    { $group: { _id: null, mttr: { $avg: '$durationSeconds' } } },
  ]);
  return agg ? Math.round(agg.mttr) : null;
};

const getServiceStats = async (service, range) => {
  const since = new Date(Date.now() - RANGES[range] * 3600 * 1000);

  const stats = await checkStats([service._id], since);
  const incidentCount = await Incident.countDocuments({
    service: service._id,
    startedAt: { $gte: since },
  });
  const mttr = await mttrSeconds({ service: service._id, startedAt: { $gte: since } });

  return { range, ...stats, incidentCount, mttrSeconds: mttr };
};

const getSummary = async (userId) => {
  const services = await Service.find({ user: userId }).select('_id currentStatus');
  const ids = services.map((s) => s._id);

  const statusCounts = { up: 0, degraded: 0, down: 0, paused: 0, unknown: 0 };
  services.forEach((s) => {
    statusCounts[s.currentStatus] = (statusCounts[s.currentStatus] || 0) + 1;
  });

  const since = new Date(Date.now() - 24 * 3600 * 1000);
  const last24h = await checkStats(ids, since);
  const openIncidents = await Incident.countDocuments({ service: { $in: ids }, status: 'open' });
  const mttr = await mttrSeconds({ service: { $in: ids } });

  return {
    totalServices: services.length,
    statusCounts,
    openIncidents,
    uptimePercent24h: last24h.uptimePercent,
    avgLatencyMs24h: last24h.avgLatencyMs,
    mttrSeconds: mttr,
  };
};

module.exports = { RANGES, getServiceStats, getSummary };