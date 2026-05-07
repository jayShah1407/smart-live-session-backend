const mongoose = require('mongoose');

const networkLogSchema = new mongoose.Schema({
    quality: { type: String, enum: ['good', 'medium', 'poor'], required: true },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });

const streamTransitionSchema = new mongoose.Schema({
    from: { type: String, required: true },
    to: { type: String, required: true },
    timestamp: { type: Date, default: Date.now },
}, { _id: false });

const sessionSchema = new mongoose.Schema({
    roomId: { type: String, required: true, unique: true },
    hostId: { type: String, required: true },
    hostName: { type: String, required: true },
    status: { type: String, enum: ['active', 'ended'], default: 'active' },
    startedAt: { type: Date, default: Date.now },
    endedAt: { type: Date },
    durationMinutes: { type: Number, default: 0 },
    peakParticipants: { type: Number, default: 1 },
    networkLogs: [networkLogSchema],
    streamTransitions: [streamTransitionSchema],
}, { timestamps: true });

// Auto-calculate duration when session ends
sessionSchema.methods.end = async function () {
    this.endedAt = new Date();
    this.durationMinutes = Math.round(
        (this.endedAt - this.startedAt) / 1000 / 60
    );
    this.status = 'ended';
    return this.save();
};

module.exports = mongoose.model('Session', sessionSchema);