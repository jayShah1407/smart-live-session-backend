const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const Participant = require('../models/Participant');

// roomId -> Set of WebSocket clients
const rooms = new Map();

const broadcast = (roomId, data, excludeWs = null) => {
    if (!rooms.has(roomId)) return;
    const msg = JSON.stringify(data);
    rooms.get(roomId).forEach(client => {
        if (client !== excludeWs && client.readyState === 1) {
            client.send(msg);
        }
    });
};

const handleConnection = (ws) => {
    ws.id = uuidv4();
    ws.roomId = null;
    ws.userId = null;

    ws.on('message', async (raw) => {
        try {
            const data = JSON.parse(raw);
            await handleMessage(ws, data);
        } catch (e) {
            ws.send(JSON.stringify({ type: 'error', message: 'Invalid message' }));
        }
    });

    ws.on('close', () => handleDisconnect(ws));
};

const handleMessage = async (ws, data) => {
    switch (data.type) {

        case 'join_room': {
            const { roomId, userId, displayName } = data;
            ws.roomId = roomId;
            ws.userId = userId;
            ws.displayName = displayName;

            if (!rooms.has(roomId)) rooms.set(roomId, new Set());
            rooms.get(roomId).add(ws);

            // Notify others in the room
            broadcast(roomId, {
                type: 'user_joined',
                userId, displayName,
                timestamp: new Date().toISOString(),
            }, ws);

            // Send current room state to the new joiner
            const activeCount = rooms.get(roomId).size;
            ws.send(JSON.stringify({
                type: 'room_state',
                roomId,
                activeUsers: activeCount,
                timestamp: new Date().toISOString(),
            }));
            break;
        }

        case 'network_change': {
            const { roomId, userId, quality, prevStreamQuality, streamQuality } = data;

            // Broadcast network change to everyone in room
            broadcast(roomId, {
                type: 'network_change',
                userId, quality, streamQuality,
                timestamp: new Date().toISOString(),
            });

            // Persist to DB
            await Session.findOneAndUpdate(
                { roomId },
                {
                    $push: {
                        networkLogs: { quality, timestamp: new Date() },
                        streamTransitions: {
                            from: prevStreamQuality || 'unknown',
                            to: streamQuality,
                            timestamp: new Date(),
                        },
                    },
                }
            );

            await Participant.findOneAndUpdate(
                { sessionId: roomId, userId, isActive: true },
                { $push: { networkQualityHistory: { quality, timestamp: new Date() } } }
            );
            break;
        }

        case 'audio_toggle': {
            const { roomId, userId, isEnabled } = data;
            broadcast(roomId, {
                type: 'audio_toggle',
                userId, isEnabled,
                timestamp: new Date().toISOString(),
            }, ws);
            break;
        }

        case 'ping':
            ws.send(JSON.stringify({ type: 'pong' }));
            break;
    }
};

const handleDisconnect = async (ws) => {
    const { roomId, userId } = ws;
    if (!roomId) return;

    if (rooms.has(roomId)) {
        rooms.get(roomId).delete(ws);
        if (rooms.get(roomId).size === 0) rooms.delete(roomId);
    }

    broadcast(roomId, {
        type: 'user_left',
        userId,
        displayName: ws.displayName,
        timestamp: new Date().toISOString(),
    });

    // Mark participant inactive
    await Participant.findOneAndUpdate(
        { sessionId: roomId, userId, isActive: true },
        { isActive: false, leftAt: new Date() }
    ).catch(() => { });

    // If the disconnecting socket is the host, end the session so the
    // admin dashboard reflects it (covers app kill / network drop, not just
    // the explicit "End" tap).
    try {
        const session = await Session.findOne({ roomId, status: 'active' });
        if (session && session.hostId === userId) {
            await session.end();
            await Participant.updateMany(
                { sessionId: roomId, isActive: true },
                { isActive: false, leftAt: new Date() }
            );
            broadcast(roomId, {
                type: 'session_ended',
                roomId,
                timestamp: new Date().toISOString(),
            });
        }
    } catch (_) { }
};

module.exports = { handleConnection };