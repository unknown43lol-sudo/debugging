const express = require('express');
const http = require('http'); // Required for WebSockets
const { WebSocketServer } = require('ws'); // The 'ws' library
const dotenv = require('dotenv');
const cors = require('cors');
const path = require('path');
const connectDB = require('./config/db');

// Load environment variables and connect to the database
dotenv.config();
connectDB();

// Create the Express app
const app = express();

// Standard middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));


// --- WebSocket Server Setup ---

// 1. Create a standard HTTP server from our Express app instance
const server = http.createServer(app);

// 2. Create a WebSocket server and attach it to the HTTP server
const wss = new WebSocketServer({ server });

// 3. Define a broadcast function to send a message to all connected clients
function broadcast(data) {
    // wss.clients is a Set of all connected clients
    wss.clients.forEach(client => {
        // Check if the connection is still open before sending
        if (client.readyState === client.OPEN) {
            client.send(JSON.stringify(data));
        }
    });
}

// 4. Make the broadcast function globally available to our Express app's routes/controllers
// This allows our adminController to call it later.
app.set('broadcast', broadcast);

// 5. Set up a listener for new WebSocket connections
wss.on('connection', ws => {
    console.log('Client connected to WebSocket');
    
    // Optional: Set up a listener for when a client disconnects
    ws.on('close', () => {
        console.log('Client disconnected from WebSocket');
    });
});
// --- End of WebSocket Setup ---


// --- API Routes ---
// These routes can now access the broadcast function via req.app.get('broadcast')
app.use('/api/admin', require('./routes/adminRoutes'));
app.use('/api/exams', require('./routes/examRoutes'));
app.use('/api/public', require('./routes/publicRoutes'));


// --- Serve Frontend ---
// This catch-all route serves the main entry page for any other request
app.get('*', (req, res) => {
    res.sendFile(path.resolve(__dirname, '../public', 'index.html'));
});


// --- Start Server ---
const PORT = process.env.PORT || 5000;

// IMPORTANT: We now listen on the combined HTTP/WebSocket 'server' object, not the 'app' object
server.listen(PORT, () => console.log(`Server (with WebSockets) running on port ${PORT}`));