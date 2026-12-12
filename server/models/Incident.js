const mongoose = require('mongoose');

const incidentSchema = new mongoose.Schema(
  {
    service: { type: mongoose.Schema.Types.ObjectId, ref: 'Service', required: true, index: true },
    status: { type: String, enum: ['open', 'resolved'], default: 'open' },
    startedAt: { type: Date, required: true },   // first failed check
    detectedAt: { type: Date, required: true },  // when the threshold was reached
    resolvedAt: { type: Date },
    durationSeconds: { type: Number },
    reason: { type: String },
    summary: { type: String },
  },
  { timestamps: true }
);

// The database itself refuses a second OPEN incident for the same service
incidentSchema.index(
  { service: 1 },
  { unique: true, partialFilterExpression: { status: 'open' } }
);

module.exports = mongoose.model('Incident', incidentSchema);