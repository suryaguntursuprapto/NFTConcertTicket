require('dotenv').config({ path: '../.env' });
const express = require('express');
const cors = require('cors');

const metadataRoutes = require('./routes/metadata');

const app = express();
const PORT = process.env.PORT || 3001;

// Middleware
app.use(cors());
app.use(express.json());

// Routes
app.use('/api/metadata', metadataRoutes);

// Health check
app.get('/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({
        name: 'Concert Ticket NFT API',
        version: '1.0.0',
        endpoints: {
            health: 'GET /health',
            generateMetadata: 'POST /api/metadata/generate',
            updateOwner: 'POST /api/metadata/update-owner',
            preview: 'POST /api/metadata/preview'
        }
    });
});

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({
        success: false,
        error: 'Internal server error'
    });
});

app.listen(PORT, () => {
    console.log(`🎵 Concert Ticket API running on port ${PORT}`);
    console.log(`📍 http://localhost:${PORT}`);
});

module.exports = app;
