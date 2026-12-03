// routes/summaryRoutes.js
const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const { getDailySummary } = require('../controllers/summary.controller');

const router = express.Router();
router.get('/daily', authMiddleware, getDailySummary);

module.exports = router;