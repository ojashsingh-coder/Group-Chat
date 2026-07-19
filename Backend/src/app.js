/**
 * Express app configuration: middleware + route mounting.
 * The actual HTTP server + WebSocket upgrade happen in server.js.
 *
 * Developed by Ojash Singh
 */

const express = require('express');
const cors = require('cors');

const usersRouter = require('./routes/users');
const groupsRouter = require('./routes/groups');
const messagesRouter = require('./routes/messages');

const app = express();

app.use(cors());
app.use(express.json());

app.get('/', (req, res) => {
  res.json({ status: 'ok', app: 'ChatSphere backend', developedBy: 'Ojash Singh' });
});

app.use('/api/users', usersRouter);
app.use('/api/groups', groupsRouter);
app.use('/api/messages', messagesRouter);

// basic 404 for unknown API routes
app.use('/api', (req, res) => {
  res.status(404).json({ error: 'Not found' });
});

module.exports = app;