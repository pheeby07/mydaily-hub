const express = require('express');

const app = express();

const PORT = 3000;

// Allow the server to receive JSON
app.use(express.json());

// Home route
app.get('/', (req, res) => {
    res.send('Daily Hub backend is running!');
});

// Test notes route
app.get('/api/notes', (req, res) => {
    res.json([
        {
            id: 1,
            title: 'My first note',
            content: 'Hello from the Daily Hub backend!'
        }
    ]);
});

app.listen(PORT, () => {
    console.log(`Daily Hub server running at http://localhost:${PORT}`);
});