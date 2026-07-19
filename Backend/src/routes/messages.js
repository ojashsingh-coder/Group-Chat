/**
 * REST endpoints for message history, search, edit and delete.
 * Base: /api/messages
 * (Sending NEW messages happens over WebSocket, not here - see src/ws/socketServer.js)
 */

const express = require('express');
const store = require('../data/store');
const { broadcastToGroup } = require('../ws/socketServer');

const router = express.Router();

// GET /api/messages/group/:groupId -> full history for a group
router.get('/group/:groupId', (req, res) => {
  res.json(store.getMessages(req.params.groupId));
});

// GET /api/messages/search?groupId=xxx&q=hello
router.get('/search', (req, res) => {
  const { groupId, q } = req.query;
  const query = (q || '').toLowerCase();
  const results = store.getMessages(groupId).filter(
    m => !m.deleted && m.content && m.content.toLowerCase().includes(query)
  );
  res.json(results);
});

// PUT /api/messages/:groupId/:messageId  body: { "content": "new text" }
router.put('/:groupId/:messageId', (req, res) => {
  const target = store.getMessages(req.params.groupId).find(m => m.id === req.params.messageId);
  if (!target) return res.status(404).json({ error: 'Message not found' });

  target.content = req.body.content;
  target.edited = true;
  broadcastToGroup(req.params.groupId, 'message', target);
  res.json(target);
});

// DELETE /api/messages/:groupId/:messageId
router.delete('/:groupId/:messageId', (req, res) => {
  const target = store.getMessages(req.params.groupId).find(m => m.id === req.params.messageId);
  if (!target) return res.status(404).json({ error: 'Message not found' });

  target.deleted = true;
  target.content = 'This message was deleted';
  broadcastToGroup(req.params.groupId, 'message', target);
  res.json(target);
});

module.exports = router;