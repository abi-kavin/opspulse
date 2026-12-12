const Service = require('../models/Service');
const Incident = require('../models/Incident');

// GET /api/incidents?status=open|resolved
exports.getIncidents = async (req, res) => {
  const serviceIds = await Service.find({ user: req.user._id }).distinct('_id');

  const filter = { service: { $in: serviceIds } };
  if (['open', 'resolved'].includes(req.query.status)) filter.status = req.query.status;

  const incidents = await Incident.find(filter)
    .populate('service', 'name url')
    .sort('-startedAt');

  res.json({ success: true, count: incidents.length, data: incidents });
};