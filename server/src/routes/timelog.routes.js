const express = require('express');
const mongoose = require('mongoose');
const router = express.Router();
const { protect } = require('../middlewares/auth.middleware');
const {
  getActiveTimer,
  startTimer,
  stopTimer,
  getAllLogs,
  updateLog,
  deleteLog,
} = require('../controllers/timelog.controller');

// Apply auth middleware to all timelog routes
router.use(protect);

const validateObjectId = (req, res, next) => {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'Invalid time log ID.' });
  }
  return next();
};

router.get('/', getAllLogs);
router.get('/active', getActiveTimer);
router.post('/start', startTimer);
router.post('/stop', stopTimer);
router.patch('/:id', validateObjectId, updateLog);
router.delete('/:id', validateObjectId, deleteLog);

module.exports = router;