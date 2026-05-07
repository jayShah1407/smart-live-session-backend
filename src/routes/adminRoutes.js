const express = require('express');
const router = express.Router();
const {
    getDashboard, getAllSessions, getSessionDetail,
} = require('../controllers/adminController');

router.get('/dashboard', getDashboard);
router.get('/sessions', getAllSessions);
router.get('/sessions/:roomId', getSessionDetail);

module.exports = router;