const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    name: { type: String, required: [true, 'Name is required'], trim: true, maxlength: 80 },
    url: {
      type: String,
      required: [true, 'URL is required'],
      trim: true,
      validate: {
        validator: (value) => {
          try {
            const u = new URL(value);
            return u.protocol === 'http:' || u.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'URL must be a valid http or https address',
      },
    },
    method: { type: String, enum: ['GET', 'HEAD'], default: 'GET' },
    intervalSeconds: { type: Number, min: 30, max: 3600, default: 60 },
    expectedStatus: { type: Number, min: 100, max: 599, default: 200 },
    timeoutMs: { type: Number, min: 1000, max: 30000, default: 10000 },
    latencyThresholdMs: { type: Number, min: 100, default: 2000 },
    failureThreshold: { type: Number, min: 1, max: 10, default: 3 },
    isActive: { type: Boolean, default: true },
    isPublic: { type: Boolean, default: true },
    currentStatus: {
      type: String,
      enum: ['unknown', 'up', 'degraded', 'down', 'paused'],
      default: 'unknown',
    },
    consecutiveFailures: { type: Number, default: 0 },
    lastCheckedAt: { type: Date },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Service', serviceSchema);