const Session = require('../models/Session');
const Participant = require('../models/Participant');

// GET /api/admin/dashboard
const getDashboard = async (req, res) => {
    try {
        const [
            totalSessions,
            activeSessions,
            totalParticipants,
            recentSessions,
        ] = await Promise.all([
            Session.countDocuments(),
            Session.countDocuments({ status: 'active' }),
            Participant.countDocuments(),
            Session.find().sort({ createdAt: -1 }).limit(10),
        ]);

        const avgDuration = await Session.aggregate([
            { $match: { status: 'ended' } },
            { $group: { _id: null, avg: { $avg: '$durationMinutes' } } },
        ]);

        res.status(200).json({
            success: true,
            stats: {
                totalSessions,
                activeSessions,
                totalParticipants,
                avgDurationMinutes: avgDuration[0]?.avg?.toFixed(1) || 0,
            },
            recentSessions,
        });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// GET /api/admin/sessions
const getAllSessions = async (req, res) => {
    try {
        const { status, limit = 20, page = 1 } = req.query;
        const filter = status ? { status } : {};

        const sessions = await Session.find(filter)
            .sort({ createdAt: -1 })
            .limit(Number(limit))
            .skip((Number(page) - 1) * Number(limit));

        const total = await Session.countDocuments(filter);

        res.status(200).json({ success: true, sessions, total, page, limit });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

// GET /api/admin/sessions/:roomId
const getSessionDetail = async (req, res) => {
    try {
        const session = await Session.findOne({ roomId: req.params.roomId });
        if (!session)
            return res.status(404).json({ message: 'Session not found' });

        const participants = await Participant.find({
            sessionId: req.params.roomId,
        }).sort({ joinedAt: 1 });

        res.status(200).json({ success: true, session, participants });
    } catch (err) {
        res.status(500).json({ message: err.message });
    }
};

module.exports = { getDashboard, getAllSessions, getSessionDetail };