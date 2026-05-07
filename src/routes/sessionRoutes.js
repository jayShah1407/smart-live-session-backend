const express = require('express');
const router = express.Router();
const {
    createSession, joinSession, leaveSession,
    endSession, logNetworkChange, getSession,
} = require('../controllers/sessionController');

router.post('/create', createSession);
router.post('/join', joinSession);
router.post('/leave', leaveSession);
router.post('/end', endSession);
router.post('/network-change', logNetworkChange);
router.get('/:roomId', getSession);

module.exports = router;