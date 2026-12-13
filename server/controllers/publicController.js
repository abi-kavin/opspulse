const Service = require('../models/Service');
const Incident = require('../models/Incident');
const { getServiceStats } = require('../services/statsService');

const overallStatus = (services) => {
  if (services.some((s) => s.status === 'down')) return 'outage';
  if (services.some((s) => s.status === 'degraded')) return 'degraded';
  return 'operational';
};

// GET /api/public/status (no login). Exposes only names and statuses,
// never URLs, ids, error details or user data.
exports.getStatus = async (req, res) => {
  const services = await Service.find({ isPublic: true }).sort('name');

  const stats = await Promise.all(services.map((s) => getServiceStats(s, '30d')));
  const list = services.map((s, i) => ({
    name: s.name,
    status: s.currentStatus,
    uptimePercent30d: stats[i].uptimePercent,
  }));

  const since = new Date(Date.now() - 14 * 24 * 3600 * 1000);
  const incidents = await Incident.find({
    service: { $in: services.map((s) => s._id) },
    startedAt: { $gte: since },
  })
    .populate('service', 'name')
    .sort('-startedAt')
    .limit(20);

  res.json({
    success: true,
    data: {
      overall: overallStatus(list),
      updatedAt: new Date(),
      services: list,
      incidents: incidents.map((i) => ({
        service: i.service?.name,
        status: i.status,
        startedAt: i.startedAt,
        resolvedAt: i.resolvedAt || null,
        durationSeconds: i.durationSeconds ?? null,
      })),
    },
  });
};