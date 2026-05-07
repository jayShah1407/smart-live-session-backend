const mongoose = require('mongoose');

const networkHistorySchema = new mongoose.Schema({
    quality: { type: String, enum: ['good', 'medium', 'poor'] },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });

const participantSchema = new mongoose.Schema({
    sessionId: { type: String, required: true },
    userId: { type: String, required: true },
    displayName: { type: String, required: true },
    role: { type: String, enum: ['host', 'viewer'], required: true },
    joinedAt: { type: Date, default: Date.now },
    leftAt: { type: Date },
    isActive: { type: Boolean, default: true },
    networkQualityHistory: [networkHistorySchema],
}, { timestamps: true });

module.exports = mongoose.model('Participant', participantSchema);