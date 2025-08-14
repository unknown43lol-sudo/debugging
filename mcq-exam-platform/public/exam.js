document.addEventListener('DOMContentLoaded', () => {
    // --- Elements ---
    const startBtn = document.getElementById('start-exam-btn');
    const examContainer = document.getElementById('exam-container');
    const timerEl = document.getElementById('timer');
    const questionContainer = document.getElementById('question-container');
    const progressBar = document.getElementById('progress-bar');
    const nextBtn = document.getElementById('next-btn');
    const prevBtn = document.getElementById('prev-btn');
    const submitBtn = document.getElementById('submit-btn');

    // --- State ---
    let examData = null;
    let currentQuestionIndex = 0;
    let studentAnswers = {};
    let timerInterval;
    let cheatingWarnings = 0;
    const MAX_WARNINGS = 3;
    let examStartTime = null;

    const teamDetailsJSON = localStorage.getItem('teamDetails');
    if (!teamDetailsJSON) {
        alert("Error: Participant details not found. Please start over.");
        window.location.href = '/index.html';
        return;
    }
    const teamDetails = JSON.parse(teamDetailsJSON);

    // --- Start Exam Logic ---
    startBtn.addEventListener('click', async () => {
        const examId = new URLSearchParams(window.location.search).get('id');
        if (!examId) {
            alert("Error: Exam ID not found!");
            return window.location.href = '/dashboard.html';
        }

        try {
            await document.documentElement.requestFullscreen();
        } catch (err) {
            return alert("Error: Fullscreen mode is required.");
        }

        document.getElementById('exam-start-modal').style.display = 'none';
        examContainer.style.display = 'block';

        try {
            const response = await fetch(`/api/exams/${examId}`);
            if (!response.ok) {
                const errData = await response.json();
                throw new Error(errData.msg || 'Failed to load exam data.');
            }
            examData = await response.json();

            if (!examData || !examData.questions || examData.questions.length === 0) {
                 throw new Error("This exam has no questions.");
            }

            examStartTime = new Date();
            initializeExam();
            
        } catch (error) {
            if (document.fullscreenElement) await document.exitFullscreen();
            alert(`Error starting exam: ${error.message}`);
            window.location.href = '/dashboard.html';
        }
    });
    
    // --- Initialization Function ---
    function initializeExam() {
        document.getElementById('exam-title').textContent = examData.title;
        startTimer(examData.durationMinutes);
        displayQuestion();
        updateNavButtons();
        
        nextBtn.addEventListener('click', handleNextClick);
        prevBtn.addEventListener('click', handlePrevClick);
        submitBtn.addEventListener('click', handleSubmitClick);
    }
    
    // --- Button Handler Functions ---
    function handleNextClick() {
        if (currentQuestionIndex < examData.questions.length - 1) {
            currentQuestionIndex++;
            displayQuestion();
            updateNavButtons();
        }
    }
    
    function handlePrevClick() {
        if (currentQuestionIndex > 0) {
            currentQuestionIndex--;
            displayQuestion();
            updateNavButtons();
        }
    }

    function handleSubmitClick() {
        const unanswered = examData.questions.length - Object.keys(studentAnswers).length;
        const confMsg = unanswered > 0 
            ? `You have ${unanswered} unanswered question(s). Are you sure you want to submit?`
            : "Are you sure you want to submit your exam?";
        if (confirm(confMsg)) submitExam(false);
    }
    
    // --- Core Exam Functions ---
    function displayQuestion() {
        if (!examData) return;
        const question = examData.questions[currentQuestionIndex];
        const optionsHTML = `<ul class="options-list">${question.options.map(option => 
            `<li class="option ${studentAnswers[question._id] === option ? 'selected' : ''}" data-question-id="${question._id}" data-value="${option}">${option}</li>`
        ).join('')}</ul>`;
        questionContainer.innerHTML = `
            <div class="question-text">
                <h3>Question ${currentQuestionIndex + 1} of ${examData.questions.length}</h3>
                <p>${question.questionText}</p>
            </div>
            ${optionsHTML}`;
        document.querySelectorAll('.option').forEach(opt => opt.addEventListener('click', handleOptionSelect));
    }

    function handleOptionSelect(e) {
        const { questionId, value } = e.target.dataset;
        studentAnswers[questionId] = value;
        displayQuestion();
        updateProgressBar();
    }

    function updateProgressBar() {
        if (!examData) return;
        const progress = (Object.keys(studentAnswers).length / examData.questions.length) * 100;
        progressBar.style.width = `${progress}%`;
    }

    function updateNavButtons() {
        prevBtn.disabled = currentQuestionIndex === 0;
        nextBtn.disabled = currentQuestionIndex === examData.questions.length - 1;
    }

    function startTimer(duration) {
        let timeLeft = duration * 60;
        timerInterval = setInterval(() => {
            const minutes = Math.floor(timeLeft / 60);
            let seconds = timeLeft % 60;
            timerEl.textContent = `Time: ${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
            if (--timeLeft < 0) {
                clearInterval(timerInterval);
                alert("Time's Up! Submitting automatically.");
                submitExam(false);
            }
        }, 1000);
    }
    
    // --- Anti-cheating and Submission ---
    document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && examData && !examData.isSubmitted) handleCheating("Exited full-screen mode."); });
    document.addEventListener('visibilitychange', () => { if (document.hidden && examData) handleCheating("Switched to another tab."); });
    document.addEventListener('contextmenu', e => e.preventDefault());
    
    function handleCheating(reason) {
        if (!examData) return;
        cheatingWarnings++;
        alert(`Warning ${cheatingWarnings}/${MAX_WARNINGS}! Reason: ${reason}`);
        if (cheatingWarnings >= MAX_WARNINGS) {
            alert("Exam Terminated! You have exceeded the warnings limit.");
            submitExam(true);
        }
    }

    async function submitExam(isDisqualified) {
        if (!examData || examData.isSubmitted) return;
        examData.isSubmitted = true;
        clearInterval(timerInterval);
        if (document.fullscreenElement) await document.exitFullscreen();
        
        const payload = { ...teamDetails, examId: examData._id, answers: studentAnswers, cheatingAttempts: cheatingWarnings, startTime: examStartTime };
        
        try {
            const response = await fetch('/api/exams/submit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) });
            const result = await response.json();
            if (!response.ok) throw new Error(result.message || 'Submission failed');
            examContainer.innerHTML = `<div class="container"><h2>Exam Complete!</h2><p>${isDisqualified ? 'You were disqualified.' : result.message}</p><h3>Your Score: ${result.score} / ${result.total}</h3><a href="/dashboard.html">Back to Dashboard</a></div>`;
        } catch (err) {
            examContainer.innerHTML = `<div class="container"><h2>Error Submitting Exam</h2><p>${err.message}. Please contact an administrator.</p></div>`;
        }
        examData = null;
    }
});