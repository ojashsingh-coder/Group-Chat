/**
 * REST endpoints for reading user / presence information.
 * Base: /api/users
 */

const express = require('express');
const store = require('../data/store');

const router = express.Router();

// GET /api/users -> list all users
router.get('/', (req, res) => {
  res.json(Array.from(store.users.values()));
});

// GET /api/users/:id
router.get('/:id', (req, res) => {
  const user = store.findUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });
  res.json(user);
});

// PATCH /api/users/:id/status  body: { "status": "ONLINE" }
router.patch('/:id/status', (req, res) => {
  const user = store.findUser(req.params.id);
  if (!user) return res.status(404).json({ error: 'User not found' });

  user.status = req.body.status;
  user.lastSeen = req.body.status === 'OFFLINE' ? 'just now' : 'online';
  res.json(user);
});

module.exports = router;