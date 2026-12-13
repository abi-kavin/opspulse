const Service = require('../models/Service');

// Demo state lives in memory: it resets to "healthy" when the server restarts
let failing = false;

const demoUrl = () => {
  const base = process.env.PUBLIC_API_URL || `http://localhost:${process.env.PORT || 5000}`;
  return `${base}/api/demo/health`;
};

// GET /api/demo/health (public): the endpoint OpsPulse monitors in the demo
exports.health = (req, res) => {
  if (failing) return res.status(503).json({ status: 'failing' });
  res.json({ status: 'ok' });
};

// POST /api/demo/setup: make sure the logged-in user has a "Demo API" service
exports.setup = async (req, res) => {
  const url = demoUrl();
  let service = await Service.findOne({ user: req.user._id, url });
  if (!service) {
    service = await Service.create({
      user: req.user._id,
      name: 'Demo API',
      url,
      intervalSeconds: 30,
      failureThreshold: 2, // opens an incident after 2 failed checks, so the demo is quick
    });
  }
  res.json({ success: true, data: { service, failing } });
};

exports.state = (req, res) => res.json({ success: true, data: { failing } });

exports.breakDemo = (req, res) => {
  failing = true;
  res.json({ success: true, data: { failing } });
};

exports.fixDemo = (req, res) => {
  failing = false;
  res.json({ success: true, data: { failing } });
};