const Result = require('../models/Result');
const Exam = require('../models/Exam'); // We still need this

exports.getGlobalResults = async (req, res) => {
    try {
        // Ensure you are NOT trying to .populate('student', 'name')
        const results = await Result.find()
            .populate('exam', 'title')
            .sort({ score: -1, submittedAt: 1 });

        res.json(results);
    } catch (error) {
        res.status(500).json({ message: "Server error fetching results." });
    }
};