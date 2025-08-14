const Question = require('../models/Question');
const Exam = require('../models/Exam');
const Result = require('../models/Result');
const { Parser } = require('json2csv');

// --- Question Management ---
exports.createQuestion = async (req, res) => {
    const { questionText, options, correctAnswer } = req.body;
    try {
        const question = new Question({ questionText, options, correctAnswer });
        await question.save();
        res.status(201).json(question);
    } catch (error) {
        res.status(400).json({ message: "Failed to create question." });
    }
};

exports.getQuestions = async (req, res) => {
    try {
        const questions = await Question.find();
        res.json(questions);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.updateQuestion = async (req, res) => { /* ... (This function can be added if needed) ... */ };

exports.deleteQuestion = async (req, res) => {
    try {
        await Question.findByIdAndDelete(req.params.id);
        res.json({ message: 'Question deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Exam Management ---
exports.createExam = async (req, res) => {
    const { title, durationMinutes, questions } = req.body;
    try {
        const exam = new Exam({ title, durationMinutes, questions });
        await exam.save();
        res.status(201).json(exam);
    } catch (error) {
        res.status(400).json({ message: error.message });
    }
};

exports.getExams = async (req, res) => {
    try {
        const exams = await Exam.find().sort({ _id: -1 });
        res.json(exams);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getExamById = async (req, res) => { /* ... (Can be added if needed for an edit page) ... */ };
exports.updateExam = async (req, res) => { /* ... (Can be added if needed for an edit page) ... */ };

exports.deleteExam = async (req, res) => {
    try {
        await Exam.findByIdAndDelete(req.params.id);
        res.json({ message: 'Exam deleted' });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.toggleExamStatus = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id);
        if (!exam) return res.status(404).json({ message: 'Exam not found' });
        exam.isActive = !exam.isActive;
        await exam.save();
        const broadcast = req.app.get('broadcast');
        broadcast({ type: 'EXAM_STATUS_CHANGED' });
        res.json({ message: `Exam is now ${exam.isActive ? 'active' : 'inactive'}.`, exam });
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

// --- Results and Analytics ---
exports.getExamResults = async (req, res) => {
    try {
        const results = await Result.find({ exam: req.params.examId })
            .populate('exam', 'title')
            .sort({ score: -1, timeTakenSeconds: 1 });
        res.json(results);
    } catch (error) {
        res.status(500).json({ message: error.message });
    }
};

exports.getExamAnalytics = async (req, res) => {
    try {
        const results = await Result.find({ exam: req.params.examId });

        if (results.length === 0) {
            return res.json({ totalSubmissions: 0, averageScore: 0, averageTime: "N/A", highestScore: 0 });
        }

        const averageScore = results.reduce((acc, r) => acc + r.score, 0) / results.length;
        const highestScore = Math.max(...results.map(r => r.score));
        
        const validTimeResults = results.filter(r => r.timeTakenSeconds != null && r.timeTakenSeconds > 0);
        let averageTime = "N/A";
        if (validTimeResults.length > 0) {
            const avgTimeInSeconds = validTimeResults.reduce((acc, r) => acc + r.timeTakenSeconds, 0) / validTimeResults.length;
            const minutes = Math.floor(avgTimeInSeconds / 60);
            const seconds = Math.round(avgTimeInSeconds % 60);
            averageTime = `${minutes}m ${seconds}s`;
        }

        res.json({
            totalSubmissions: results.length,
            averageScore: averageScore.toFixed(2),
            averageTime: averageTime,
            highestScore: highestScore,
        });

    } catch (error) {
        res.status(500).json({ message: "Server error" });
    }
};

exports.exportResults = async (req, res) => {
    try {
        const results = await Result.find({ exam: req.params.examId });
        if (!results.length) return res.status(404).json({ message: 'No results to export' });
        
        const fields = ['student1Name', 'student1RegNo', 'student2Name', 'student2RegNo', 'classAndSec', 'score', 'timeTakenSeconds', 'cheatingAttempts', 'submittedAt'];
        const json2csvParser = new Parser({ fields });
        const csv = json2csvParser.parse(results.map(r => r.toObject()));

        res.header('Content-Type', 'text/csv');
        res.attachment(`results-exam-${req.params.examId}.csv`);
        res.send(csv);
    } catch (error) {
        res.status(500).json({ message: 'Server Error on export' });
    }
};