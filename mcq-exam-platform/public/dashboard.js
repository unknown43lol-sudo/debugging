document.addEventListener('DOMContentLoaded', () => {
    // 1. Get team details and redirect if they don't exist
    const teamDetailsJSON = localStorage.getItem('teamDetails');
    if (!teamDetailsJSON) {
        window.location.href = '/index.html';
        return;
    }
    const teamDetails = JSON.parse(teamDetailsJSON);

    // 2. Get references to key DOM elements
    const studentNameEl = document.getElementById('student-name');
    const examListContainer = document.getElementById('exam-list-container');
    const refreshBtn = document.getElementById('refresh-exams-btn');
    const logoutBtn = document.getElementById('logout-btn');

    // 3. Update the welcome message
    let welcomeMessage = teamDetails.student1Name;
    if (teamDetails.student2Name) {
        welcomeMessage += ` & ${teamDetails.student2Name}`;
    }
    studentNameEl.textContent = welcomeMessage;
    
    // --- WebSocket Client Logic ---
    // Connect to the WebSocket server using the current page's host
    const socket = new WebSocket(`ws://${window.location.host}`);

    socket.onopen = () => console.log('WebSocket connection established.');
    socket.onclose = () => console.log('WebSocket connection closed.');

    // Listen for messages pushed from the server
    socket.onmessage = (event) => {
        const message = JSON.parse(event.data);

        // If the server tells us the exam status has changed, update the UI
        if (message.type === 'EXAM_STATUS_CHANGED') {
            console.log('Received exam status update from server. Refreshing exam list...');
            
            examListContainer.innerHTML = '<p style="color: blue; font-weight: bold;">Exam list updated by admin. Refreshing...</p>';
            
            // Wait a moment so the user can see the message, then fetch new data
            setTimeout(() => {
                fetchAndDisplayExams();
            }, 1500);
        }
    };
    // --- End of WebSocket Client Logic ---


    // 4. Create a reusable function to fetch and display exams
    function fetchAndDisplayExams() {
        examListContainer.innerHTML = '<p>Checking for available exams...</p>';
        const { student1RegNo, student2RegNo } = teamDetails;
        
        fetch(`/api/exams/available?regNo1=${student1RegNo}&regNo2=${student2RegNo || ''}`)
            .then(res => {
                if (!res.ok) return res.json().then(err => { throw new Error(err.message || 'Server error'); });
                return res.json();
            })
            .then(exams => {
                if (exams.length === 0) {
                    examListContainer.innerHTML = '<p>No new exams are available for your team. An admin may activate one soon.</p>';
                    return;
                }
                examListContainer.innerHTML = exams.map(exam => `
                    <div class="exam-item">
                        <h3>${exam.title}</h3>
                        <p>Duration: ${exam.durationMinutes} minutes</p>
                        <button class="start-exam-btn" data-exam-id="${exam._id}">Start Exam</button>
                    </div>
                `).join('');
            })
            .catch(err => {
                console.error("Error loading exams:", err);
                examListContainer.innerHTML = `<p style="color: red;">Could not load exams: ${err.message}</p>`;
            });
    }

    // 5. Initial load of exams when the page is ready
    fetchAndDisplayExams();

    // 6. Add event listeners for buttons
    refreshBtn.addEventListener('click', fetchAndDisplayExams);
    
    // Use event delegation for the dynamically created "Start Exam" buttons
    document.addEventListener('click', (e) => {
        const startButton = e.target.closest('.start-exam-btn');
        if (startButton) {
            const examId = startButton.dataset.examId;
            if (examId) {
                window.location.href = `/exam.html?id=${examId}`;
            }
        }
    });
    
    logoutBtn.textContent = 'Change Team / Exit';
    logoutBtn.addEventListener('click', () => {
        localStorage.removeItem('teamDetails');
        window.location.href = '/index.html';
    });
});