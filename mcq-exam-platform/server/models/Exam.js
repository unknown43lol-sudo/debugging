const mongoose = require('mongoose');

const ExamSchema = new mongoose.Schema({
    title: { type: String, required: true },
    questions: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Question' }],
    durationMinutes: { type: Number, required: true },
    // ADD THIS NEW FIELD:
    isActive: { type: Boolean, default: false }, 
});

module.exports = mongoose.model('Exam', ExamSchema);