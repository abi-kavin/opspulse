const mongoose = require('mongoose');
const Service = require('../models/Service');
const CheckResult = require('../models/CheckResult');
const Incident = require('../models/Incident');

// Only these fields can be set by the user (blocks sneaky fields like "user")
const ALLOWED = [
  'name', 'url', 'method', 'intervalSeconds', 'expectedStatus',
  'timeoutMs', 'latencyThresholdMs', 'failureThreshold', 'isActive', 'isPublic',
];

const pick = (body) =>
  Object.fromEntries(Object.entries(body).filter(([key]) => ALLOWED.includes(key)));

// Find a service only if it belongs to the logged-in user
const findOwned = async (req) => {
  if (!mongoose.isValidObjectId(req.params.id)) return null;
  return Service.findOne({ _id: req.params.id, user: req.user._id });
};

const sendValidationError = (err, res) => {
  if (err.name === 'ValidationError') {
    const errors = Object.values(err.errors).map((e) => e.message);
    return res.status(400).json({ success: false, message: 'Validation failed', errors });
  }
  throw err;
};

const notFound = (res) =>
  res.status(404).json({ success: false, message: 'Service not found' });

exports.createService = async (req, res) => {
  try {
    const service = await Service.create({ ...pick(req.body), user: req.user._id });
    res.status(201).json({ success: true, data: service });
  } catch (err) {
    sendValidationError(err, res);
  }
};

exports.getServices = async (req, res) => {
  const services = await Service.find({ user: req.user._id }).sort('-createdAt');
  res.json({ success: true, count: services.length, data: services });
};

exports.getService = async (req, res) => {
  const service = await findOwned(req);
  if (!service) return notFound(res);
  res.json({ success: true, data: service });
};

exports.updateService = async (req, res) => {
  const service = await findOwned(req);
  if (!service) return notFound(res);

  try {
    const changes = pick(req.body);
    Object.assign(service, changes);

    // Pausing / resuming changes the status shown on the dashboard
    if (changes.isActive === false) service.currentStatus = 'paused';
    if (changes.isActive === true && service.currentStatus === 'paused') {
      service.currentStatus = 'unknown';
    }

    await service.save();
    res.json({ success: true, data: service });
  } catch (err) {
    sendValidationError(err, res);
  }
};

exports.deleteService = async (req, res) => {
  const service = await findOwned(req);
  if (!service) return notFound(res);

  // Remove the service's history too, so no orphaned data is left behind
  await Promise.all([
    CheckResult.deleteMany({ service: service._id }),
    Incident.deleteMany({ service: service._id }),
  ]);
  await service.deleteOne();

  res.json({ success: true, message: 'Service deleted' });
};