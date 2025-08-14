const Exam = require('../models/Exam');
const Result = require('../models/Result');

// --- GET AVAILABLE EXAMS FOR A TEAM ---
exports.getAvailableExams = async (req, res) => {
    const { regNo1, regNo2 } = req.query;

    if (!regNo1) {
        return res.status(400).json({ message: "Student 1 Registration number is required." });
    }

    try {
        let teamQuery;
        if (regNo2) {
            teamQuery = { $or: [{ student1RegNo: regNo1, student2RegNo: regNo2 }, { student1RegNo: regNo2, student2RegNo: regNo1 }] };
        } else {
            teamQuery = { student1RegNo: regNo1, student2RegNo: { $in: [null, ''] } };
        }

        const takenExams = await Result.find(teamQuery).select('exam -_id');
        const takenExamIds = takenExams.map(result => result.exam);

        const availableExams = await Exam.find({
            _id: { $nin: takenExamIds },
            isActive: true
        }).select('title durationMinutes');
        
        res.json(availableExams);
    } catch (error) {
        console.error("Error in getAvailableExams:", error);
        res.status(500).json({ message: "Server error while fetching available exams." });
    }
};

// --- GET A SPECIFIC EXAM'S DETAILS AND QUESTIONS ---
exports.getExamDetails = async (req, res) => {
    try {
        const exam = await Exam.findById(req.params.id).populate('questions');
        if (!exam) return res.status(404).json({ msg: 'Exam not found.' });
        if (!exam.isActive) return res.status(403).json({ msg: 'This exam is not currently active.' });
        if (!exam.questions || exam.questions.length === 0) return res.status(404).json({ msg: 'This exam has no questions.' });

        exam.questions.sort(() => Math.random() - 0.5);
        const sanitizedQuestions = exam.questions.map(q => {
            if (!q || !q.toObject) return null;
            const questionObject = q.toObject();
            if (questionObject.options) questionObject.options.sort(() => Math.random() - 0.5);
            const { correctAnswer, ...questionData } = questionObject;
            return questionData;
        }).filter(q => q !== null);

        res.json({ _id: exam._id, title: exam.title, durationMinutes: exam.durationMinutes, questions: sanitizedQuestions });
    } catch (err) {
        console.error('Server Error in getExamDetails:', err);
        res.status(500).json({ msg: 'Server error while fetching exam details.' });
    }
};

// --- SUBMIT EXAM RESULTS ---
exports.submitExam = async (req, res) => {
    const { examId, answers, cheatingAttempts, startTime, student1Name, student1RegNo, student2Name, student2RegNo, classAndSec } = req.body;
    
    if (!student1RegNo || !examId) {
        return res.status(400).json({ message: "Required details are missing from submission." });
    }

    try {
        const exam = await Exam.findById(examId).populate('questions');
        if (!exam) return res.status(404).json({ message: "Exam not found." });

        let score = 0;
        for (const question of exam.questions) {
            if (answers[question._id.toString()] === question.correctAnswer) score++;
        }

        let timeTakenSeconds = null;
        if (startTime) {
            timeTakenSeconds = Math.round((new Date() - new Date(startTime)) / 1000);
        }

        const newResult = new Result({
            student1Name, student1RegNo, student2Name, student2RegNo, classAndSec,
            exam: examId, score, answers, timeTakenSeconds, cheatingAttempts, ipAddress: req.ip,
        });

        await newResult.save();

        const broadcast = req.app.get('broadcast');
        broadcast({ type: 'NEW_RESULT_SUBMITTED', examId: examId });

        res.status(201).json({ message: 'Exam submitted successfully!', score: score, total: exam.questions.length });
    } catch (err) {
        if (err.code === 11000) return res.status(409).json({ message: "This team has already submitted an entry for this exam." });
        console.error("Error submitting exam:", err);
        res.status(500).send('Server Error');
    }
};