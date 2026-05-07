require('dotenv').config();
const http = require('http');
const { WebSocketServer } = require('ws');
const app = require('./src/app');
const connectDB = require('./src/config/db');
const { handleConnection } = require('./src/websocket/wsHandler');

const PORT = process.env.PORT || 8080;

const start = async () => {
    await connectDB();

    const server = http.createServer(app);

    // Attach WebSocket to same server
    const wss = new WebSocketServer({ server, path: '/ws' });
    wss.on('connection', handleConnection);

    server.listen(PORT, () => {
        console.log(`Server running on http://localhost:${PORT}`);
        console.log(`WebSocket ready on ws://localhost:${PORT}/ws`);
    });
};

start();