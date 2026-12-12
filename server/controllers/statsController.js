const mongoose = require('mongoose');
const Service = require('../models/Service');
const stats = require('../services/statsService');

// Find a service only if it belongs to the logged-in user
const findOwned = (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Service.findOne({ _id: req.params.id, user: req.user._id });
};

// GET /api/services/:id/stats?range=24h|7d|30d
exports.getServiceStats = async (req, res) => {
  const range = req.query.range || '24h';
  if (!stats.RANGES[range]) {
    return res.status(400).json({ success: false, message: 'range must be 24h, 7d or 30d' });
  }

  const service = await findOwned(req);
  if (!service) return res.status(404).json({ success: false, message: 'Service not found' });

  res.json({ success: true, data: await stats.getServiceStats(service, range) });
};

// GET /api/dashboard/summary
exports.getSummary = async (req, res) => {
  res.json({ success: true, data: await stats.getSummary(req.user._id) });
};