/**
 * In-memory "database" for the demo app.
 * Good enough for a college project - no MongoDB/Postgres setup required.
 * Data lives only in RAM and resets whenever the server restarts.
 *
 * Developed by Ojash Singh
 */

const users = new Map();      // id -> user object
const groups = new Map();     // id -> group object
const messagesByGroup = new Map(); // groupId -> array of messages (oldest -> newest)

function getMessages(groupId) {
  if (!messagesByGroup.has(groupId)) {
    messagesByGroup.set(groupId, []);
  }
  return messagesByGroup.get(groupId);
}

function addMessage(message) {
  getMessages(message.groupId).push(message);
}

function findUser(id) {
  return users.get(id);
}

function findGroup(id) {
  return groups.get(id);
}

function deleteGroupMessages(groupId) {
  messagesByGroup.delete(groupId);
}

module.exports = {
  users,
  groups,
  getMessages,
  addMessage,
  findUser,
  findGroup,
  deleteGroupMessages,
};