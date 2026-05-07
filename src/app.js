const express = require('express');
const cors = require('cors');
const sessionRoutes = require('./routes/sessionRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

app.use(cors());
app.use(express.json());

// Health check
app.get('/health', (req, res) =>
    res.json({ status: 'ok', timestamp: new Date().toISOString() })
);

// Routes
app.use('/api/sessions', sessionRoutes);
app.use('/api/admin', adminRoutes);

// 404 handler
app.use((req, res) => res.status(404).json({ message: 'Route not found' }));

module.exports = app;