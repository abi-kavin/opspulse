const mongoose = require('mongoose');

const checkResultSchema = new mongoose.Schema({
  service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true },
  statusCode: { type: Number, default: null },
  responseTimeMs: { type: Number, required: true },
  success: { type: Boolean, required: true },
  error: { type: String, default: null },
  // The TTL index deletes check results automatically after 30 days
  checkedAt: { type: Date, default: Date.now, index: { expires: '30d' } },
});

// Fast lookup of the latest checks for one service
checkResultSchema.index({ service: 1, checkedAt: -1 });

module.exports = mongoose.model('CheckResult', checkResultSchema);