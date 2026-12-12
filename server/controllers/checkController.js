const mongoose = require('mongoose');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const { runCheck } = require('../services/checkService');

// Find a service only if it belongs to the logged-in user
const findOwned = (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Service.findOne({ _id: req.params.id, user: req.user._id });
};

const notFound = (res) =>
  res.status(404).json({ success: false, message: 'Service not found' });

// POST /api/services/:id/check  -> run one check now
exports.checkNow = async (req, res) => {
  const service = await findOwned(req);
  if (!service) return notFound(res);

  const result = await runCheck(service);
  res.json({ success: true, data: result });
};

// GET /api/services/:id/checks  -> latest check results
exports.getChecks = async (req, res) => {
  const service = await findOwned(req);
  if (!service) return notFound(res);

  const limit = Math.min(parseInt(req.query.limit, 10) || 50, 200);
  const checks = await CheckResult.find({ service: service._id })
    .sort('-checkedAt')
    .limit(limit);

  res.json({ success: true, count: checks.length, data: checks });
};