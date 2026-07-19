/**
 * Entry point for the ChatSphere backend.
 * Developed by Ojash Singh
 */

const http = require('http');
const app = require('./src/app');
const { initWebSocketServer } = require('./src/ws/socketServer');
const { seed } = require('./src/data/seedData');

const PORT = process.env.PORT || 5000;

// preload sample users, groups and 100+ messages so the UI never looks empty
seed();

const server = http.createServer(app);

// attach the WebSocket server to the same HTTP server (shares port 5000)
initWebSocketServer(server);

server.listen(PORT, () => {
  console.log('=========================================');
  console.log(` Group Chat App backend running on :${PORT}`);
  console.log(' Developed by Ojash Singh');
  console.log('=========================================');
});