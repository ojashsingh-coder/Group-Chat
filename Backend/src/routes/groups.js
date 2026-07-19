/**
 * REST endpoints for group management: create, update, delete,
 * add/remove members, promote/dismiss admins.
 * Base: /api/groups
 *
 * Whenever a group's membership/admin list/details change, we broadcast
 * a 'group.updated' (or 'group.deleted') event to every connected
 * WebSocket client so every open tab stays in sync in real time —
 * not just the person who made the change.
 */

const express = require('express');
const { v4: uuidv4 } = require('uuid');
const store = require('../data/store');
const { broadcastToAll } = require('../ws/socketServer');

const router = express.Router();

function isAdmin(group, userId) {
  return !!group && Array.isArray(group.adminIds) && group.adminIds.includes(userId);
}

// GET /api/groups -> list all groups
router.get('/', (req, res) => {
  res.json(Array.from(store.groups.values()));
});

// GET /api/groups/:id
router.get('/:id', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });
  res.json(group);
});

// POST /api/groups -> create a new group
router.post('/', (req, res) => {
  const { name, description, avatarColor, avatarIcon, memberIds, createdBy } = req.body;
  if (!name || !name.trim()) return res.status(400).json({ error: 'Group name is required' });

  const id = 'g-' + uuidv4().slice(0, 8);
  const members = Array.from(new Set([...(memberIds || []), createdBy].filter(Boolean)));

  const group = {
    id,
    name: name.trim(),
    description: description || '',
    avatarColor: avatarColor || '#00A884',
    avatarIcon: avatarIcon || '💬',
    memberIds: members,
    adminIds: createdBy ? [createdBy] : [],
    createdBy: createdBy || null,
    unreadCount: 0,
    lastMessagePreview: 'Group created',
    lastMessageTime: new Date().toISOString(),
  };

  store.groups.set(id, group);
  res.status(201).json(group);
});

// PATCH /api/groups/:id -> update name/description/avatar
router.patch('/:id', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { name, description, avatarColor, avatarIcon } = req.body;
  if (name && name.trim()) group.name = name.trim();
  if (description !== undefined) group.description = description;
  if (avatarColor) group.avatarColor = avatarColor;
  if (avatarIcon) group.avatarIcon = avatarIcon;

  broadcastToAll('group.updated', group);
  res.json(group);
});

// DELETE /api/groups/:id  body: { requesterId }
router.delete('/:id', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { requesterId } = req.body || {};
  if (!isAdmin(group, requesterId)) {
    return res.status(403).json({ error: 'Only a group admin can delete this group' });
  }

  store.groups.delete(req.params.id);
  broadcastToAll('group.deleted', { groupId: req.params.id });
  res.status(204).send();
});

// POST /api/groups/:id/leave?userId=xxx  -> voluntary self-exit (no admin check)
router.post('/:id/leave', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const userId = req.query.userId;
  group.memberIds = group.memberIds.filter(id => id !== userId);
  group.adminIds = (group.adminIds || []).filter(id => id !== userId);

  broadcastToAll('group.updated', group);
  res.json(group);
});

// POST /api/groups/:id/members  body: { userIds: [...], requesterId }
router.post('/:id/members', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { userIds, requesterId } = req.body || {};
  if (!isAdmin(group, requesterId)) {
    return res.status(403).json({ error: 'Only a group admin can add members' });
  }
  (userIds || []).forEach(uid => {
    if (!group.memberIds.includes(uid)) group.memberIds.push(uid);
  });

  broadcastToAll('group.updated', group);
  res.json(group);
});

// DELETE /api/groups/:id/members/:userId  body: { requesterId }
router.delete('/:id/members/:userId', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { requesterId } = req.body || {};
  if (!isAdmin(group, requesterId)) {
    return res.status(403).json({ error: 'Only a group admin can remove members' });
  }

  const { userId } = req.params;
  group.memberIds = group.memberIds.filter(id => id !== userId);
  group.adminIds = (group.adminIds || []).filter(id => id !== userId);

  broadcastToAll('group.updated', group);
  res.json(group);
});

// POST /api/groups/:id/admins/:userId  body: { requesterId }  -> promote to admin
router.post('/:id/admins/:userId', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { requesterId } = req.body || {};
  if (!isAdmin(group, requesterId)) {
    return res.status(403).json({ error: 'Only a group admin can promote members' });
  }

  const { userId } = req.params;
  if (!group.memberIds.includes(userId)) {
    return res.status(400).json({ error: 'User is not a member of this group' });
  }
  if (!group.adminIds) group.adminIds = [];
  if (!group.adminIds.includes(userId)) group.adminIds.push(userId);

  broadcastToAll('group.updated', group);
  res.json(group);
});

// DELETE /api/groups/:id/admins/:userId  body: { requesterId }  -> dismiss admin
router.delete('/:id/admins/:userId', (req, res) => {
  const group = store.findGroup(req.params.id);
  if (!group) return res.status(404).json({ error: 'Group not found' });

  const { requesterId } = req.body || {};
  if (!isAdmin(group, requesterId)) {
    return res.status(403).json({ error: 'Only a group admin can dismiss admins' });
  }

  const { userId } = req.params;
  group.adminIds = (group.adminIds || []).filter(id => id !== userId);

  broadcastToAll('group.updated', group);
  res.json(group);
});

module.exports = router;