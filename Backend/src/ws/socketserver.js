/**
 * Real-time WebSocket layer (native `ws`, no STOMP/SockJS needed).
 *
 * Protocol - JSON messages sent over a single WebSocket connection per client:
 *
 * Client -> Server:
 *   { type: 'subscribe',   groupId }
 *   { type: 'unsubscribe', groupId }
 *   { type: 'chat.send',     payload: Message }
 *   { type: 'chat.typing',   payload: TypingEvent }
 *   { type: 'chat.presence', payload: PresenceEvent }
 *
 * Server -> Client:
 *   { type: 'message',  groupId, payload: Message }       (broadcast to group subscribers)
 *   { type: 'typing',   groupId, payload: TypingEvent }    (broadcast to group subscribers)
 *   { type: 'presence', payload: PresenceEvent }           (broadcast to everyone)
 *
 * Developed by Ojash Singh
 */

const { WebSocketServer } = require('ws');
const { v4: uuidv4 } = require('uuid');
const store = require('../data/store');

let wss = null;
// Track which groupIds each connected socket is subscribed to
const subscriptions = new Map(); // ws -> Set<groupId>

function initWebSocketServer(server) {
  wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', ws => {
    subscriptions.set(ws, new Set());

    ws.on('message', raw => {
      let msg;
      try {
        msg = JSON.parse(raw.toString());
      } catch (err) {
        return; // ignore malformed frames
      }
      handleClientMessage(ws, msg);
    });

    ws.on('close', () => {
      subscriptions.delete(ws);
    });
  });

  console.log('WebSocket server ready at /ws');
}

function handleClientMessage(ws, msg) {
  switch (msg.type) {
    case 'subscribe':
      subscriptions.get(ws)?.add(msg.groupId);
      break;

    case 'unsubscribe':
      subscriptions.get(ws)?.delete(msg.groupId);
      break;

    case 'chat.send':
      handleChatSend(msg.payload);
      break;

    case 'chat.typing':
      broadcastToGroup(msg.payload.groupId, 'typing', msg.payload);
      break;

    case 'chat.presence':
      handlePresence(msg.payload);
      break;

    default:
      break;
  }
}

function handleChatSend(incoming) {
  if (!incoming.id) incoming.id = uuidv4();
  if (!incoming.timestamp) incoming.timestamp = new Date().toISOString();
  if (!incoming.status) incoming.status = 'SENT';
  if (!incoming.type) incoming.type = 'TEXT';

  const sender = store.findUser(incoming.senderId);
  if (sender) incoming.senderName = sender.name;

  store.addMessage(incoming);

  const group = store.findGroup(incoming.groupId);
  if (group) {
    const preview = incoming.type === 'TEXT' ? incoming.content : `📎 ${incoming.type}`;
    group.lastMessagePreview = (incoming.senderName ? incoming.senderName + ': ' : '') + preview;
    group.lastMessageTime = incoming.timestamp;
  }

  // first broadcast as SENT, then simulate DELIVERED shortly after (kept simple/synchronous for a demo app)
  broadcastToGroup(incoming.groupId, 'message', incoming);

  incoming.status = 'DELIVERED';
  broadcastToGroup(incoming.groupId, 'message', incoming);
}

function handlePresence(evt) {
  const user = store.findUser(evt.userId);
  if (user) {
    user.status = evt.status;
    user.lastSeen = evt.lastSeen || (evt.status === 'ONLINE' ? 'online' : 'just now');
  }
  broadcastToAll('presence', evt);
}

// send an event to every client subscribed to a given group
function broadcastToGroup(groupId, type, payload) {
  if (!wss) return;
  const frame = JSON.stringify({ type, groupId, payload });
  wss.clients.forEach(client => {
    const subs = subscriptions.get(client);
    if (subs && subs.has(groupId) && client.readyState === client.OPEN) {
      client.send(frame);
    }
  });
}

// send an event to every connected client, regardless of subscriptions
function broadcastToAll(type, payload) {
  if (!wss) return;
  const frame = JSON.stringify({ type, payload });
  wss.clients.forEach(client => {
    if (client.readyState === client.OPEN) {
      client.send(frame);
    }
  });
}

module.exports = { initWebSocketServer, broadcastToGroup, broadcastToAll };