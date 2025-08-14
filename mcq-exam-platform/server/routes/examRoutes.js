const express = require('express');
const router = express.Router();

// Import the controller functions from the renamed controller file
const { 
    getAvailableExams, 
    getExamDetails, 
    submitExam 
} = require('../controllers/examController');

//
// NO MORE AUTHENTICATION MIDDLEWARE IS NEEDED HERE.
// All routes are now open to the public.
//

// @route   GET /api/exams/available
// @desc    Get all active exams available for a specific team
// @access  Public
router.get('/available', getAvailableExams);

// @route   GET /api/exams/:id
// @desc    Get the details and questions for a specific exam
// @access  Public
router.get('/:id', getExamDetails);

// @route   POST /api/exams/submit
// @desc    Submit a team's answers for an exam
// @access  Public
router.post('/submit', submitExam);

module.exports = router;