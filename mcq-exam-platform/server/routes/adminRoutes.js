const express = require('express');
const router = express.Router();
const {
    createQuestion, getQuestions, updateQuestion, deleteQuestion,
    createExam, getExams, getExamById, updateExam, deleteExam, toggleExamStatus,
    getExamResults, getExamAnalytics, exportResults
} = require('../controllers/adminController');

// All admin routes are open, 'secured' by the obscurity of the admin panel URL.

// Question Management Routes
router.route('/questions').post(createQuestion).get(getQuestions);
router.route('/questions/:id').put(updateQuestion).delete(deleteQuestion);

// Exam Management Routes
router.route('/exams').post(createExam).get(getExams);
router.route('/exams/:id').get(getExamById).put(updateExam).delete(deleteExam);
router.put('/exams/:id/toggle-status', toggleExamStatus);

// Results & Analytics Routes
router.get('/results/exam/:examId', getExamResults);
router.get('/analytics/exam/:examId', getExamAnalytics); // NEW ROUTE
router.get('/results/export/:examId', exportResults);

module.exports = router;