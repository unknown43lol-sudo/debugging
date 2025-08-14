document.addEventListener('DOMContentLoaded', () => {
    fetch('/api/public/results')
        .then(res => res.json())
        .then(results => {
            const tbody = document.getElementById('leaderboard-body');
            if (results.length === 0) {
                tbody.innerHTML = '<tr><td colspan="6">No results have been submitted yet.</td></tr>';
                return;
            }
            
            tbody.innerHTML = results.map((result, index) => {
                // Format the names and register numbers based on whether Student 2 exists
                const names = result.student2Name 
                    ? `${result.student1Name} & ${result.student2Name}` 
                    : result.student1Name;
                
                const registerNumbers = result.student2RegisterNumber 
                    ? `${result.student1RegisterNumber} & ${result.student2RegisterNumber}` 
                    : result.student1RegisterNumber;
                
                return `
                    <tr>
                        <td>${index + 1}</td>
                        <td>${names}</td>
                        <td>${result.exam.title}</td>
                        <td>${result.score}</td>
                        <td>${new Date(result.submittedAt).toLocaleDateString()}</td>
                        <td>${registerNumbers}</td>
                    </tr>
                `;
            }).join('');
        })
        .catch(err => {
            console.error(err);
            document.getElementById('leaderboard-body').innerHTML = '<tr><td colspan="6">Could not load leaderboard.</td></tr>';
        });
});