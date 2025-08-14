const mongoose = require('mongoose');

const ResultSchema = new mongoose.Schema({
    // Participant Details
    student1Name: { type: String, required: true },
    student1RegNo: { type: String, required: true },
    student2Name: { type: String, required: false }, // Optional for single participants
    student2RegNo: { type: String, required: false }, // Optional for single participants
    classAndSec: { type: String, required: true },

    // Exam and Score Details
    exam: { type: mongoose.Schema.Types.ObjectId, ref: 'Exam', required: true },
    score: { type: Number, required: true },
    answers: { type: Map, of: String },
    
    // Analytics and Metadata
    timeTakenSeconds: { type: Number, required: false }, // NEW FIELD
    submittedAt: { type: Date, default: Date.now },
    cheatingAttempts: { type: Number, default: 0 },
    ipAddress: { type: String },
});

// A compound index to prevent the same team from submitting the same exam twice.
ResultSchema.index({ exam: 1, student1RegNo: 1, student2RegNo: 1 });

module.exports = mongoose.model('Result', ResultSchema);