const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const Participant = require('../models/Participant');

// POST /api/sessions/create
const createSession = async (req, res) => {
    try {
        const { roomId: providedRoomId, hostId, hostName } = req.body;
        if (!hostId || !hostName)
            return res.status(400).json({ message: 'hostId and hostName required' });

        // Prefer the client-supplied id (the VideoSDK meetingId) so the DB
        // session and the VideoSDK room share the same id.
        const roomId = providedRoomId || `room-${uuidv4().slice(0, 8)}`;
        const session = await Session.create({ roomId, hostId, hostName });

        // Add host as first participant
        await Participant.create({
            sessionId: roomId, userId: hostId,
            displayName: hostName, role: 'host',
        });

        res.status(201).json({ success: true, session });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// POST /api/sessions/join
const joinSession = async (req, res) => {
    try {
        const { roomId, userId, displayName } = req.body;
        if (!roomId || !userId || !displayName)
            return res.status(400).json({ message: 'roomId, userId, displayName required' });

        const session = await Session.findOne({ roomId, status: 'active' });
        if (!session)
            return res.status(404).json({ message: 'Session not found or already ended' });

        // Check if already joined
        const existing = await Participant.findOne({ sessionId: roomId, userId, isActive: true });
        if (existing)
            return res.status(200).json({ success: true, message: 'Already in session', session });

        const participant = await Participant.create({
            sessionId: roomId, userId, displayName, role: 'viewer',
        });

        // Update peak participants
        const activeCount = await Participant.countDocuments({ sessionId: roomId, isActive: true });
        if (activeCount > session.peakParticipants) {
            session.peakParticipants = activeCount;
            await session.save();
        }

        res.status(200).json({ success: true, session, participant });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// POST /api/sessions/leave
const leaveSession = async (req, res) => {
    try {
        const { roomId, userId } = req.body;

        const participant = await Participant.findOneAndUpdate(
            { sessionId: roomId, userId, isActive: true },
            { isActive: false, leftAt: new Date() },
            { new: true }
        );

        if (!participant)
            return res.status(404).json({ message: 'Participant not found' });

        res.status(200).json({ success: true, participant });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// POST /api/sessions/end
const endSession = async (req, res) => {
    try {
        const { roomId, hostId } = req.body;

        const session = await Session.findOne({ roomId, hostId });
        if (!session)
            return res.status(404).json({ message: 'Session not found' });

        await session.end();

        // Mark all participants inactive
        await Participant.updateMany(
            { sessionId: roomId, isActive: true },
            { isActive: false, leftAt: new Date() }
        );

        res.status(200).json({ success: true, session });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// POST /api/sessions/network-change
const logNetworkChange = async (req, res) => {
    try {
        const { roomId, userId, quality, streamQuality } = req.body;

        // Log on session
        await Session.findOneAndUpdate(
            { roomId },
            {
                $push: {
                    networkLogs: { quality, timestamp: new Date() },
                    streamTransitions: {
                        from: req.body.prevStreamQuality || 'unknown',
                        to: streamQuality,
                        timestamp: new Date(),
                    },
                },
            }
        );

        // Log on participant
        await Participant.findOneAndUpdate(
            { sessionId: roomId, userId, isActive: true },
            { $push: { networkQualityHistory: { quality, timestamp: new Date() } } }
        );

        res.status(200).json({ success: true });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// GET /api/sessions/:roomId
const getSession = async (req, res) => {
    try {
        const session = await Session.findOne({ roomId: req.params.roomId });
        if (!session)
            return res.status(404).json({ message: 'Session not found' });

        const participants = await Participant.find({ sessionId: req.params.roomId });
        res.status(200).json({ success: true, session, participants });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports = {
    createSession, joinSession, leaveSession,
    endSession, logNetworkChange, getSession,
};