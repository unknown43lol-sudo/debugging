document.addEventListener('DOMContentLoaded', () => {
    // No login token check is needed. Access is handled by the entry page.
    const headers = { 'Content-Type': 'application/json' };
    
    // State variable to track which exam's results are currently being viewed
    let currentlyViewedExamId = null; 

    // --- WebSocket Logic for Real-Time Updates ---
    const socket = new WebSocket(`ws://${window.location.host}`);
    socket.onopen = () => console.log('Admin panel connected to WebSocket.');
    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);
        
        // If a new result is submitted for the exam we are currently looking at, refresh the view
        if (message.type === 'NEW_RESULT_SUBMITTED' && message.examId === currentlyViewedExamId) {
            console.log('New result received for currently viewed exam. Refreshing...');
            fetchAndDisplayResults(currentlyViewedExamId); // Automatically refresh results and analytics
        }
        
        // If an exam status changes, we should reload the main exams list
        if (message.type === 'EXAM_STATUS_CHANGED') {
            console.log('Exam status changed. Refreshing exams list...');
            loadExams();
        }
    };

    // --- Initial Data Loading on Page Load ---
    loadQuestions();
    loadExams();
    loadExamsForSelection();

    // --- Reusable Data Loading and Display Functions ---

    function loadQuestions() {
        const listContainer = document.getElementById('question-list-container');
        const selectEl = document.getElementById('exam-questions');

        fetch('/api/admin/questions', { headers })
            .then(res => res.json())
            .then(questions => {
                listContainer.innerHTML = '';
                selectEl.innerHTML = '';

                if (questions.length === 0) {
                    listContainer.innerHTML = '<p>No questions found. Add one using the form above.</p>';
                    selectEl.innerHTML = '<option disabled>Please add questions first</option>';
                    return;
                }

                const table = document.createElement('table');
                table.innerHTML = `<thead><tr><th>Question Text</th><th>Actions</th></tr></thead><tbody></tbody>`;
                const tbody = table.querySelector('tbody');

                questions.forEach(q => {
                    const row = document.createElement('tr');
                    row.innerHTML = `<td>${q.questionText}</td><td><button type="button" class="action-btn delete-btn" data-id="${q._id}">Delete</button></td>`;
                    tbody.appendChild(row);
                    selectEl.add(new Option(`${q.questionText.substring(0, 60)}...`, q._id));
                });
                listContainer.appendChild(table);
            })
            .catch(error => {
                console.error('Error loading questions:', error);
                listContainer.innerHTML = '<p style="color: red;">Could not load questions.</p>';
            });
    }

    function loadExams() {
        const listWrapper = document.getElementById('exam-list-table-wrapper');
        fetch('/api/admin/exams', { headers })
            .then(res => res.json())
            .then(exams => {
                if (exams.length === 0) {
                    listWrapper.innerHTML = '<p>No exams have been created yet.</p>';
                    return;
                }
                const table = document.createElement('table');
                table.innerHTML = `<thead><tr><th>Title</th><th>Status</th><th>Actions</th></tr></thead><tbody id="exam-list-tbody"></tbody>`;
                const tbody = table.querySelector('tbody');
                exams.forEach(exam => {
                    const row = document.createElement('tr');
                    const statusClass = exam.isActive ? 'active' : 'inactive';
                    row.innerHTML = `
                        <td>${exam.title}</td>
                        <td><span class="toggle-btn ${statusClass}">${exam.isActive ? 'Active' : 'Inactive'}</span></td>
                        <td>
                            <button type="button" class="action-btn toggle-btn ${statusClass}" data-id="${exam._id}">Toggle Status</button>
                            <button type="button" class="action-btn delete-btn" data-id="${exam._id}">Delete Exam</button>
                        </td>`;
                    tbody.appendChild(row);
                });
                listWrapper.innerHTML = '';
                listWrapper.appendChild(table);
            });
    }

    function loadExamsForSelection() {
        fetch('/api/admin/exams', { headers })
            .then(res => res.json())
            .then(exams => {
                const selectEl = document.getElementById('results-exam-select');
                selectEl.innerHTML = '<option value="">-- Select an Exam --</option>';
                exams.forEach(exam => selectEl.add(new Option(exam.title, exam._id)));
            });
    }

    async function fetchAndDisplayResults(examId) {
        if (!examId) return;
        currentlyViewedExamId = examId;
        const resultsDisplay = document.getElementById('results-display');
        const analyticsContainer = document.getElementById('exam-analytics-container');

        resultsDisplay.innerHTML = '<p>Loading results...</p>';
        analyticsContainer.style.display = 'none';
        analyticsContainer.innerHTML = '';

        const analyticsPromise = fetch(`/api/admin/analytics/exam/${examId}`, { headers }).then(res => res.json());
        const resultsPromise = fetch(`/api/admin/results/exam/${examId}`, { headers }).then(res => res.json());
        
        try {
            const [analytics, results] = await Promise.all([analyticsPromise, resultsPromise]);

            if (analytics) {
                analyticsContainer.innerHTML = `
                    <div class="stat-card"><h4>Submissions</h4><p>${analytics.totalSubmissions}</p></div>
                    <div class="stat-card"><h4>Highest Score</h4><p>${analytics.highestScore}</p></div>
                    <div class="stat-card"><h4>Average Score</h4><p>${analytics.averageScore}</p></div>
                    <div class="stat-card"><h4>Average Time</h4><p>${analytics.averageTime}</p></div>`;
                analyticsContainer.style.display = 'flex';
            }

            if (results.length === 0) {
                 resultsDisplay.innerHTML = '<p>No results have been submitted for this exam yet.</p>';
                 return;
            }

            const tableHTML = `
                <h3>Detailed Results</h3>
                <table>
                    <thead><tr><th>Participant(s)</th><th>Reg. No(s)</th><th>Class</th><th>Score</th><th>Time Taken</th></tr></thead>
                    <tbody>
                        ${results.map(r => `
                            <tr>
                                <td>${r.student2Name ? `${r.student1Name} & ${r.student2Name}` : r.student1Name}</td>
                                <td>${r.student2RegNo ? `${r.student1RegNo}, ${r.student2RegNo}` : r.student1RegNo}</td>
                                <td>${r.classAndSec}</td>
                                <td>${r.score}</td>
                                <td>${r.timeTakenSeconds ? `${Math.floor(r.timeTakenSeconds / 60)}m ${r.timeTakenSeconds % 60}s` : 'N/A'}</td>
                            </tr>`).join('')}
                    </tbody>
                </table>`;
            resultsDisplay.innerHTML = tableHTML;
        } catch (err) {
             resultsDisplay.innerHTML = `<p style="color: red;">Could not load data: ${err.message}</p>`;
        }
    }

    // --- Event Listeners for Forms and Actions ---

    document.getElementById('create-question-form').addEventListener('submit', async e => {
        e.preventDefault();
        const questionData = {
            questionText: document.getElementById('q-text').value.trim(),
            options: [
                document.getElementById('q-option-correct').value.trim(),
                document.getElementById('q-option-2').value.trim(),
                document.getElementById('q-option-3').value.trim(),
                document.getElementById('q-option-4').value.trim(),
            ],
            correctAnswer: document.getElementById('q-option-correct').value.trim()
        };
        if (questionData.options.some(opt => opt === '')) return alert('Please fill in all four option fields.');
        try {
            const res = await fetch('/api/admin/questions', { method: 'POST', headers, body: JSON.stringify(questionData) });
            if (!res.ok) throw new Error('Server error');
            alert('Question added successfully!');
            e.target.reset();
            loadQuestions();
        } catch (err) { alert('Error: Could not add question.'); }
    });

    document.getElementById('create-exam-form').addEventListener('submit', async e => {
        e.preventDefault();
        const selectedQuestions = [...document.getElementById('exam-questions').selectedOptions].map(opt => opt.value);
        if (selectedQuestions.length === 0 || !selectedQuestions[0]) return alert('Please select at least one question.');
        const examData = {
            title: document.getElementById('exam-title').value,
            durationMinutes: document.getElementById('exam-duration').value,
            questions: selectedQuestions
        };
        try {
            await fetch('/api/admin/exams', { method: 'POST', headers, body: JSON.stringify(examData) });
            alert('Exam created successfully!');
            e.target.reset();
            loadExams();
            loadExamsForSelection();
        } catch (err) { alert('Error: Could not create exam.'); }
    });

    document.getElementById('view-results-form').addEventListener('submit', e => {
        e.preventDefault();
        const examId = document.getElementById('results-exam-select').value;
        fetchAndDisplayResults(examId);
    });

    document.getElementById('question-list-container').addEventListener('click', async e => {
        if (e.target.classList.contains('delete-btn')) {
            const id = e.target.dataset.id;
            if (confirm('Delete this question permanently?')) {
                await fetch(`/api/admin/questions/${id}`, { method: 'DELETE', headers });
                loadQuestions();
            }
        }
    });

    document.getElementById('exam-list-container').addEventListener('click', async e => {
        const id = e.target.dataset.id;
        if (!id) return;
        if (e.target.classList.contains('toggle-btn')) {
            await fetch(`/api/admin/exams/${id}/toggle-status`, { method: 'PUT', headers });
            loadExams();
        }
        if (e.target.classList.contains('delete-btn')) {
            if (confirm('Delete this exam permanently?')) {
                await fetch(`/api/admin/exams/${id}`, { method: 'DELETE', headers });
                loadExams();
                loadExamsForSelection();
            }
        }
    });

    document.getElementById('logout-btn').addEventListener('click', () => {
        window.location.href = '/index.html';
    });
});