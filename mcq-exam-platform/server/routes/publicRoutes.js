const express = require('express');
const router = express.Router();
const { getGlobalResults } = require('../controllers/publicController');

// @route   GET /api/public/results
// @desc    Get all exam results for public leaderboard
router.get('/results', getGlobalResults);

module.exports = router;