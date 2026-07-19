# ChatSphere 💬

**A real-time, WhatsApp-style group chat application.**

Built with a Node.js/Express backend, native WebSockets for real-time messaging, and a plain HTML/CSS/JavaScript frontend — no frameworks, no build step.

Developed by **Ojash Singh**

---

## Features

- 🔴 **Real-time messaging** — instant delivery via WebSockets, no polling
- 👥 **Group chats** — create groups, add/remove members, promote/dismiss admins
- 🛡️ **Admin controls** — only group admins can add members, remove members, or delete the group
- ✍️ **Typing indicators** — see when someone else is typing
- ✅ **Read receipts** — sent / delivered ticks like WhatsApp
- 💬 **Reply, edit, and delete** messages
- 🔍 **Search** — search across groups and within an open chat
- 🌗 **Light & dark themes**
- 📎 **Attachment UI** — image/PDF/document sending (demo UI, no real file storage)
- 🎨 **WhatsApp-inspired UI** — familiar sidebar, chat bubbles, and nav rail
- 🧪 **Pre-seeded demo data** — 8 sample users, 5 groups, 100+ realistic messages so it never looks empty

---

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Node.js, Express |
| Real-time | native WebSocket (`ws`) |
| Data | In-memory store (no database setup required) |
| Frontend | HTML, CSS, JavaScript (vanilla, no build tools) |

---

## Project structure

```
project-root/
├── backend/
│   ├── server.js                 # entry point
│   ├── package.json
│   └── src/
│       ├── app.js                # Express app: CORS, JSON, routes
│       ├── data/
│       │   ├── store.js          # in-memory data store
│       │   └── seedData.js       # sample users, groups, messages
│       ├── routes/
│       │   ├── users.js
│       │   ├── groups.js
│       │   └── messages.js
│       └── ws/
│           └── socketServer.js   # WebSocket: chat, typing, presence
│
└── frontend/
    ├── index.html
    ├── css/style.css
    └── js/app.js
```

---

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 18+ and npm
- A modern browser

### 1. Clone the repo

```bash
git clone https://github.com/<your-username>/chatsphere-group-chat.git
cd chatsphere-group-chat
```

### 2. Start the backend

```bash
cd backend
npm install
npm run dev
```

You should see:
```
Group Chat App backend running on :5000
```

### 3. Start the frontend (in a second terminal)

```bash
cd frontend
npx serve -l 3000
```

### 4. Open the app

Visit **http://localhost:3000** in your browser.

---

## Demo mode

There's no real authentication — this is intentional to keep the project focused on the chat functionality itself. Click the avatar in the bottom-left of the nav rail to switch between demo users and try messaging as different people, including admin vs. non-admin permissions.

---

## WebSocket protocol

The frontend and backend communicate over a single WebSocket connection at `ws://localhost:5000/ws`, using simple JSON frames:

**Client → Server**
```json
{ "type": "subscribe", "groupId": "g-cse4" }
{ "type": "chat.send", "payload": { "groupId": "...", "senderId": "...", "content": "...", "type": "TEXT" } }
{ "type": "chat.typing", "payload": { "groupId": "...", "userId": "...", "isTyping": true } }
{ "type": "chat.presence", "payload": { "userId": "...", "status": "ONLINE" } }
```

**Server → Client**
```json
{ "type": "message", "groupId": "...", "payload": { ...Message } }
{ "type": "typing", "groupId": "...", "payload": { ...TypingEvent } }
{ "type": "presence", "payload": { ...PresenceEvent } }
{ "type": "group.updated", "payload": { ...Group } }
{ "type": "group.deleted", "payload": { "groupId": "..." } }
```

---

## Notes & limitations

- All data is stored **in memory** and resets whenever the backend restarts — there's no database.
- Attachments (image/PDF/document) are **UI only**; no real file upload/storage.
- There's no authentication system — see "Demo mode" above.

---

## License

This project was built as a personal/college project. No formal license applied.

---

**Developed by Ojash Singh**
