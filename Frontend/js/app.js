/**
 * ChatSphere frontend — WhatsApp-style group chat client.
 * Talks to the Express + ws backend (see /src/app.js and /src/ws/socketServer.js).
 * Developed by Ojash Singh
 */

(function () {
  'use strict';

  // =========================================================
  // CONFIG
  // =========================================================
  const API_BASE = window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1'
    ? 'http://localhost:5000/api'
    : `${window.location.protocol}//${window.location.hostname}:5000/api`;
  const WS_URL = API_BASE.replace(/^http/, 'ws').replace(/\/api$/, '/ws');

  const EMOJIS = ['😀','😁','😂','🤣','😊','😍','😘','😜','🤔','😎','😢','😭','😡','👍','👎','🙏','👏','🔥','🎉','❤️',
    '💯','😴','🤗','😇','🙄','😅','🥳','🤩','😱','🤝','✅','❌','⭐','💡','📌','📎','👋','🙌','💪','🤦'];

  // =========================================================
  // STATE
  // =========================================================
  let users = [];
  let groups = [];
  const messagesCache = new Map(); // groupId -> [messages]
  let currentUser = null;
  let activeGroupId = null;
  let ws = null;
  let wsConnected = false;
  let replyTarget = null;
  let typingSendTimer = null;
  let searchQuery = '';
  let chatSearchQuery = '';
  const typingUsers = new Map(); // groupId -> Set(userName)

  // =========================================================
  // DOM
  // =========================================================
  const $ = (id) => document.getElementById(id);
  const bootLoader = $('bootLoader');
  const appShell = $('appShell');
  const meAvatarBtn = $('meAvatarBtn');
  const meInitialsEl = $('meInitials');
  const themeToggle = $('themeToggle');
  const newGroupBtn = $('newGroupBtn');
  const searchInput = $('searchInput');
  const groupListEl = $('groupList');
  const emptyState = $('emptyState');
  const chatWindow = $('chatWindow');
  const backBtn = $('backBtn');
  const chatHeaderAvatar = $('chatHeaderAvatar');
  const chatHeaderInfo = $('chatHeaderInfo');
  const chatHeaderName = $('chatHeaderName');
  const chatHeaderSub = $('chatHeaderSub');
  const searchInChatBtn = $('searchInChatBtn');
  const groupInfoBtn = $('groupInfoBtn');
  const chatSearchBar = $('chatSearchBar');
  const chatSearchInput = $('chatSearchInput');
  const chatSearchClose = $('chatSearchClose');
  const messagesEl = $('messagesEl');
  const typingIndicator = $('typingIndicator');
  const typingName = $('typingName');
  const replyPreview = $('replyPreview');
  const replyPreviewName = $('replyPreviewName');
  const replyPreviewText = $('replyPreviewText');
  const replyPreviewClose = $('replyPreviewClose');
  const emojiBtn = $('emojiBtn');
  const attachBtn = $('attachBtn');
  const emojiPicker = $('emojiPicker');
  const attachMenu = $('attachMenu');
  const messageInput = $('messageInput');
  const sendBtn = $('sendBtn');
  const infoPanel = $('infoPanel');
  const closeInfoBtn = $('closeInfoBtn');
  const infoPanelBody = $('infoPanelBody');
  const newGroupOverlay = $('newGroupOverlay');
  const newGroupName = $('newGroupName');
  const newGroupDesc = $('newGroupDesc');
  const memberPicker = $('memberPicker');
  const cancelNewGroup = $('cancelNewGroup');
  const confirmNewGroup = $('confirmNewGroup');
  const toastStack = $('toastStack');
  const chatArea = $('chatArea');
  const sidebar = $('sidebar');

  // =========================================================
  // UTILS
  // =========================================================
  function escapeHtml(str) {
    return (str || '').replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
  }

  function initials(name) {
    if (!name) return '?';
    return name.trim().split(/\s+/).map(p => p[0]).slice(0, 2).join('').toUpperCase();
  }

  function fmtTime(iso) {
    const d = new Date(iso);
    let h = d.getHours();
    const m = d.getMinutes().toString().padStart(2, '0');
    const ampm = h >= 12 ? 'PM' : 'AM';
    h = h % 12; if (h === 0) h = 12;
    return `${h}:${m} ${ampm}`;
  }

  function fmtDayLabel(iso) {
    const d = new Date(iso);
    const today = new Date();
    const yest = new Date(); yest.setDate(today.getDate() - 1);
    const sameDay = (a, b) => a.toDateString() === b.toDateString();
    if (sameDay(d, today)) return 'Today';
    if (sameDay(d, yest)) return 'Yesterday';
    return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
  }

  function toast(msg) {
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    toastStack.appendChild(el);
    setTimeout(() => el.remove(), 3000);
  }

  function closeFloatingMenus() {
    document.querySelectorAll('.user-switch-menu, .chat-menu').forEach(el => el.remove());
  }

  function findUser(id) { return users.find(u => u.id === id); }
  function findGroup(id) { return groups.find(g => g.id === id); }
  function isGroupAdmin(group, userId) { return !!group && Array.isArray(group.adminIds) && group.adminIds.includes(userId); }

  // Stable hash so each sender always gets the same distinguishing name
  // color in group chats, like WhatsApp assigns per-participant colors.
  function senderColorClass(userId) {
    let hash = 0;
    const str = userId || '';
    for (let i = 0; i < str.length; i++) hash = (hash * 31 + str.charCodeAt(i)) >>> 0;
    return `s${hash % 8}`;
  }

  // =========================================================
  // API
  // =========================================================
  async function api(path, options = {}) {
    const res = await fetch(`${API_BASE}${path}`, {
      headers: { 'Content-Type': 'application/json' },
      ...options,
    });
    if (!res.ok) {
      let err = {};
      try { err = await res.json(); } catch (e) { /* ignore */ }
      throw new Error(err.error || `Request failed (${res.status})`);
    }
    if (res.status === 204) return null;
    return res.json();
  }

  const Api = {
    getUsers: () => api('/users'),
    getGroups: () => api('/groups'),
    getMessages: (groupId) => api(`/messages/group/${groupId}`),
    createGroup: (body) => api('/groups', { method: 'POST', body: JSON.stringify(body) }),
    updateGroup: (id, body) => api(`/groups/${id}`, { method: 'PATCH', body: JSON.stringify(body) }),
    deleteGroup: (id, requesterId) => api(`/groups/${id}`, { method: 'DELETE', body: JSON.stringify({ requesterId }) }),
    leaveGroup: (id, userId) => api(`/groups/${id}/leave?userId=${userId}`, { method: 'POST' }),
    addMembers: (id, userIds, requesterId) => api(`/groups/${id}/members`, { method: 'POST', body: JSON.stringify({ userIds, requesterId }) }),
    removeMember: (id, userId, requesterId) => api(`/groups/${id}/members/${userId}`, { method: 'DELETE', body: JSON.stringify({ requesterId }) }),
    makeAdmin: (id, userId, requesterId) => api(`/groups/${id}/admins/${userId}`, { method: 'POST', body: JSON.stringify({ requesterId }) }),
    dismissAdmin: (id, userId, requesterId) => api(`/groups/${id}/admins/${userId}`, { method: 'DELETE', body: JSON.stringify({ requesterId }) }),
    editMessage: (groupId, messageId, content) => api(`/messages/${groupId}/${messageId}`, { method: 'PUT', body: JSON.stringify({ content }) }),
    deleteMessage: (groupId, messageId) => api(`/messages/${groupId}/${messageId}`, { method: 'DELETE' }),
  };

  // =========================================================
  // WEBSOCKET
  // =========================================================
  function setConnectionIndicator(connected) {
    if (!sendBtn) return;
    sendBtn.classList.toggle('offline', !connected);
    sendBtn.title = connected ? 'Send' : 'Reconnecting…';
  }

  function connectWS() {
    ws = new WebSocket(WS_URL);

    ws.addEventListener('open', () => {
      wsConnected = true;
      setConnectionIndicator(true);
      groups.forEach(g => ws.send(JSON.stringify({ type: 'subscribe', groupId: g.id })));
      sendPresence('ONLINE');
    });

    ws.addEventListener('message', (evt) => {
      let frame;
      try { frame = JSON.parse(evt.data); } catch (e) { return; }
      handleWSFrame(frame);
    });

    ws.addEventListener('close', () => {
      wsConnected = false;
      setConnectionIndicator(false);
      setTimeout(connectWS, 2000);
    });
  }

  function wsSend(obj) {
    if (ws && ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj));
  }

  function sendPresence(status) {
    if (!currentUser) return;
    wsSend({ type: 'chat.presence', payload: { userId: currentUser.id, status, lastSeen: status === 'ONLINE' ? 'online' : 'just now' } });
  }

  function handleWSFrame(frame) {
    switch (frame.type) {
      case 'message': onIncomingMessage(frame.groupId, frame.payload); break;
      case 'typing': onTyping(frame.groupId, frame.payload); break;
      case 'presence': onPresence(frame.payload); break;
      case 'group.updated': onGroupUpdated(frame.payload); break;
      case 'group.deleted': onGroupDeleted(frame.payload.groupId); break;
      default: break;
    }
  }

  function onIncomingMessage(groupId, msg) {
    const list = messagesCache.get(groupId) || [];
    const idx = list.findIndex(m => m.id === msg.id);
    if (idx >= 0) list[idx] = msg; else list.push(msg);
    messagesCache.set(groupId, list);

    const group = findGroup(groupId);
    if (group) {
      const preview = msg.deleted ? 'This message was deleted' : (msg.type === 'TEXT' ? msg.content : `📎 ${msg.type}`);
      group.lastMessagePreview = (msg.senderName ? msg.senderName + ': ' : '') + preview;
      group.lastMessageTime = msg.timestamp;
      if (groupId !== activeGroupId && msg.senderId !== currentUser.id) {
        group.unreadCount = (group.unreadCount || 0) + (idx >= 0 ? 0 : 1);
      }
    }
    renderGroupList();

    if (groupId === activeGroupId) {
      renderMessages();
      scrollMessagesToBottom();
    }
  }

  function onTyping(groupId, evt) {
    if (evt.userId === currentUser.id) return;
    if (!typingUsers.has(groupId)) typingUsers.set(groupId, new Map());
    const map = typingUsers.get(groupId);
    if (evt.isTyping) {
      map.set(evt.userId, evt.userName || 'Someone');
      clearTimeout(map._timer);
      map._timer = setTimeout(() => { map.delete(evt.userId); renderTyping(); }, 3000);
    } else {
      map.delete(evt.userId);
    }
    renderTyping();
  }

  function renderTyping() {
    if (!activeGroupId) return;
    const map = typingUsers.get(activeGroupId);
    const names = map ? [...map.values()] : [];
    if (names.length) {
      typingIndicator.hidden = false;
      typingName.textContent = `${names.join(', ')} ${names.length > 1 ? 'are' : 'is'} typing`;
    } else {
      typingIndicator.hidden = true;
    }
  }

  function onPresence(evt) {
    const user = findUser(evt.userId);
    if (user) {
      user.status = evt.status;
      user.lastSeen = evt.lastSeen || (evt.status === 'ONLINE' ? 'online' : 'just now');
    }
    renderGroupList();
    if (activeGroupId) renderChatHeader(findGroup(activeGroupId));
  }

  function onGroupUpdated(updated) {
    const idx = groups.findIndex(g => g.id === updated.id);
    if (idx >= 0) groups[idx] = updated; else groups.push(updated);
    renderGroupList();
    if (activeGroupId === updated.id) {
      renderChatHeader(updated);
      if (!infoPanel.hidden) renderInfoPanel(updated);
      if (!updated.memberIds.includes(currentUser.id)) {
        toast('You were removed from this group');
        closeActiveChat();
      }
    }
  }

  function onGroupDeleted(groupId) {
    groups = groups.filter(g => g.id !== groupId);
    renderGroupList();
    if (activeGroupId === groupId) {
      toast('This group was deleted');
      closeActiveChat();
    }
  }

  // =========================================================
  // RENDER: ME / THEME
  // =========================================================
  function renderMe() {
    meInitialsEl.textContent = initials(currentUser.name);
    meAvatarBtn.style.background = currentUser.avatarColor;
  }

  function toggleUserSwitchMenu() {
    closeFloatingMenus();
    const menu = document.createElement('div');
    menu.className = 'user-switch-menu';
    menu.innerHTML = users.map(u => `
      <button data-uid="${u.id}" class="${u.id === currentUser.id ? 'active' : ''}">
        <span class="avatar" style="width:26px;height:26px;font-size:10px;background:${u.avatarColor}">${initials(u.name)}</span>
        <span>${escapeHtml(u.name)}${u.id === currentUser.id ? ' (you)' : ''}</span>
      </button>
    `).join('');
    document.body.appendChild(menu);
    const rect = meAvatarBtn.getBoundingClientRect();
    menu.style.position = 'fixed';
    menu.style.top = `${rect.bottom + 6}px`;
    menu.style.left = `${rect.left}px`;
    menu.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        switchUser(btn.dataset.uid);
        menu.remove();
      });
    });
    setTimeout(() => {
      document.addEventListener('click', function handler(e) {
        if (!menu.contains(e.target) && e.target !== meAvatarBtn) {
          menu.remove();
          document.removeEventListener('click', handler);
        }
      });
    }, 0);
  }

  function switchUser(userId) {
    const u = findUser(userId);
    if (!u) return;
    sendPresence('OFFLINE');
    currentUser = u;
    localStorage.setItem('chatsphere_user', userId);
    renderMe();
    renderGroupList();
    sendPresence('ONLINE');
    if (activeGroupId) {
      const g = findGroup(activeGroupId);
      if (g && !g.memberIds.includes(currentUser.id)) {
        closeActiveChat();
      } else {
        renderMessages();
        renderChatHeader(g);
      }
    }
    toast(`Switched to ${u.name}`);
  }

  function applyTheme(theme) {
    if (theme === 'dark') document.documentElement.setAttribute('data-theme', 'dark');
    else document.documentElement.removeAttribute('data-theme');
    localStorage.setItem('chatsphere_theme', theme);
  }

  // =========================================================
  // RENDER: GROUP LIST
  // =========================================================
  function renderGroupList() {
    const mine = groups.filter(g => g.memberIds.includes(currentUser.id));
    const filtered = mine.filter(g => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      if (g.name.toLowerCase().includes(q)) return true;
      const msgs = messagesCache.get(g.id) || [];
      return msgs.some(m => m.content && m.content.toLowerCase().includes(q));
    });
    filtered.sort((a, b) => new Date(b.lastMessageTime || 0) - new Date(a.lastMessageTime || 0));

    if (!filtered.length) {
      groupListEl.innerHTML = `<div style="padding:30px 20px;text-align:center;color:var(--text-muted);font-size:13px;">
        ${searchQuery ? 'No groups match your search' : 'No groups yet — tap + to create one'}
      </div>`;
      return;
    }

    groupListEl.innerHTML = filtered.map(g => {
      const admin = isGroupAdmin(g, currentUser.id);
      const time = g.lastMessageTime ? fmtTime(g.lastMessageTime) : '';
      return `
      <div class="group-item ${g.id === activeGroupId ? 'active' : ''}" data-gid="${g.id}">
        <div class="group-avatar" style="background:${g.avatarColor}">${g.avatarIcon || '💬'}</div>
        <div class="group-meta">
          <div class="group-meta-top">
            <span class="group-name">${escapeHtml(g.name)}</span>
            <span class="group-time">${time}</span>
          </div>
          <div class="group-preview-row">
            <span class="group-preview">${escapeHtml((g.lastMessagePreview || '').slice(0, 46))}</span>
            ${g.unreadCount ? `<span class="unread-badge">${g.unreadCount}</span>` : ''}
          </div>
        </div>
        ${admin ? `<button class="group-delete-btn" data-del-gid="${g.id}" title="Delete group">
          <svg viewBox="0 0 24 24" width="15" height="15"><path fill="currentColor" d="M9 3a1 1 0 0 0-1 1v1H4a1 1 0 1 0 0 2h1v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7h1a1 1 0 1 0 0-2h-4V4a1 1 0 0 0-1-1Zm1 6a1 1 0 0 1 2 0v9a1 1 0 1 1-2 0Zm4 0a1 1 0 0 1 2 0v9a1 1 0 1 1-2 0Z"/></svg>
        </button>` : ''}
      </div>`;
    }).join('');

    groupListEl.querySelectorAll('.group-item').forEach(item => {
      item.addEventListener('click', (e) => {
        if (e.target.closest('[data-del-gid]')) return;
        openGroup(item.dataset.gid);
      });
    });
    groupListEl.querySelectorAll('[data-del-gid]').forEach(btn => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        confirmDeleteGroup(btn.dataset.delGid);
      });
    });
  }

  async function confirmDeleteGroup(groupId) {
    const g = findGroup(groupId);
    if (!g) return;
    if (!confirm(`Delete "${g.name}"? This will remove it for everyone. This can't be undone.`)) return;
    try {
      await Api.deleteGroup(groupId, currentUser.id);
      groups = groups.filter(x => x.id !== groupId);
      if (activeGroupId === groupId) closeActiveChat();
      renderGroupList();
      toast('Group deleted');
    } catch (err) {
      toast(err.message || 'Could not delete group');
    }
  }

  // =========================================================
  // RENDER: CHAT WINDOW
  // =========================================================
  function closeActiveChat() {
    activeGroupId = null;
    chatWindow.hidden = true;
    emptyState.hidden = false;
    infoPanel.hidden = true;
    appShell.classList.remove('with-info');
    renderGroupList();
  }

  async function openGroup(groupId) {
    const group = findGroup(groupId);
    if (!group) return;

    activeGroupId = groupId;
    group.unreadCount = 0;
    emptyState.hidden = true;
    chatWindow.hidden = false;
    chatSearchBar.hidden = true;
    chatSearchQuery = '';
    replyTarget = null;
    replyPreview.hidden = true;
    sidebar.classList.add('hidden-mobile');
    chatArea.classList.remove('hidden-mobile');

    renderChatHeader(group);
    renderGroupList();

    if (!messagesCache.has(groupId)) {
      try {
        const history = await Api.getMessages(groupId);
        messagesCache.set(groupId, history);
      } catch (err) {
        messagesCache.set(groupId, []);
        toast('Could not load message history');
      }
    }
    renderMessages();
    scrollMessagesToBottom();
    wsSend({ type: 'subscribe', groupId });
  }

  function renderChatHeader(group) {
    chatHeaderAvatar.style.background = group.avatarColor;
    chatHeaderAvatar.textContent = group.avatarIcon || '💬';
    chatHeaderName.textContent = group.name;
    const onlineCount = group.memberIds
      .map(findUser)
      .filter(u => u && u.status === 'ONLINE').length;
    chatHeaderSub.textContent = `${group.memberIds.length} members${onlineCount ? `, ${onlineCount} online` : ''}`;
  }

  function renderMessages() {
    const list = (messagesCache.get(activeGroupId) || []);
    const filtered = chatSearchQuery
      ? list.filter(m => m.content && m.content.toLowerCase().includes(chatSearchQuery.toLowerCase()))
      : list;

    let html = '';
    let lastDay = null;
    filtered.forEach(m => {
      const day = fmtDayLabel(m.timestamp);
      if (day !== lastDay) {
        html += `<div class="day-divider"><span>${day}</span></div>`;
        lastDay = day;
      }
      html += renderBubble(m);
    });
    messagesEl.innerHTML = html || `<div class="day-divider"><span>No messages ${chatSearchQuery ? 'match your search' : 'yet — say hi!'}</span></div>`;

    messagesEl.querySelectorAll('.bubble').forEach(b => {
      b.querySelector('[data-reply]')?.addEventListener('click', () => startReply(b.dataset.mid));
      b.querySelector('[data-edit]')?.addEventListener('click', () => startEdit(b.dataset.mid));
      b.querySelector('[data-delete]')?.addEventListener('click', () => deleteMsg(b.dataset.mid));
    });
  }

  function renderBubble(m) {
    const out = m.senderId === currentUser.id;
    const sender = findUser(m.senderId);
    const replyMsg = m.replyToId ? (messagesCache.get(activeGroupId) || []).find(x => x.id === m.replyToId) : null;
    const ticks = m.status === 'READ' ? '✓✓' : m.status === 'DELIVERED' ? '✓✓' : '✓';
    const ticksClass = m.status === 'READ' ? 'ticks read' : 'ticks';

    let contentHtml = '';
    if (m.deleted) {
      contentHtml = `<span>This message was deleted</span>`;
    } else if (m.type === 'TEXT') {
      contentHtml = `<span>${escapeHtml(m.content)}</span>`;
    } else {
      contentHtml = `<div class="attachment-chip">${attachIcon(m.type)} ${escapeHtml(m.attachmentName || m.content || m.type)}</div>`;
    }

    return `
    <div class="msg-row ${out ? 'out' : 'in'}">
      <div class="bubble ${m.deleted ? 'deleted' : ''}" data-mid="${m.id}">
        ${!out ? `<span class="sender-name ${senderColorClass(m.senderId)}">${escapeHtml(sender ? sender.name : m.senderName || 'Unknown')}</span>` : ''}
        ${replyMsg ? `<div class="reply-quote"><strong>${escapeHtml(replyMsg.senderName || '')}</strong><br>${escapeHtml((replyMsg.content || '').slice(0, 60))}</div>` : ''}
        ${contentHtml}
        <div class="meta-row">
          ${m.edited && !m.deleted ? '<span class="edited-tag">edited</span>' : ''}
          <span>${fmtTime(m.timestamp)}</span>
          ${out && !m.deleted ? `<span class="${ticksClass}">${ticks}</span>` : ''}
        </div>
        ${!m.deleted ? `
        <div class="msg-actions">
          <button data-reply title="Reply">↩</button>
          ${out ? `<button data-edit title="Edit">✎</button><button data-delete title="Delete">🗑</button>` : ''}
        </div>` : ''}
      </div>
    </div>`;
  }

  function attachIcon(type) {
    if (type === 'IMAGE') return '🖼️';
    if (type === 'PDF') return '📄';
    return '📁';
  }

  function scrollMessagesToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // =========================================================
  // COMPOSER
  // =========================================================
  function startReply(messageId) {
    const list = messagesCache.get(activeGroupId) || [];
    const m = list.find(x => x.id === messageId);
    if (!m) return;
    replyTarget = m;
    replyPreviewName.textContent = m.senderName || 'Message';
    replyPreviewText.textContent = m.deleted ? 'This message was deleted' : (m.content || m.type);
    replyPreview.hidden = false;
    messageInput.focus();
  }

  function startEdit(messageId) {
    const list = messagesCache.get(activeGroupId) || [];
    const m = list.find(x => x.id === messageId);
    if (!m || m.type !== 'TEXT') return toast('Only text messages can be edited');
    const next = prompt('Edit message', m.content);
    if (next == null || !next.trim() || next === m.content) return;
    Api.editMessage(activeGroupId, messageId, next.trim()).catch(() => toast('Could not edit message'));
  }

  function deleteMsg(messageId) {
    if (!confirm('Delete this message for everyone?')) return;
    Api.deleteMessage(activeGroupId, messageId).catch(() => toast('Could not delete message'));
  }

  function sendCurrentMessage() {
    const content = messageInput.value.trim();
    if (!content || !activeGroupId) return;

    if (!wsConnected) {
      toast('Not connected to the server — reconnecting… try again in a moment');
      return;
    }

    const payload = {
      groupId: activeGroupId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      content,
      type: 'TEXT',
      replyToId: replyTarget ? replyTarget.id : null,
    };
    wsSend({ type: 'chat.send', payload });

    messageInput.value = '';
    messageInput.style.height = 'auto';
    replyTarget = null;
    replyPreview.hidden = true;
    sendTypingSignal(false);
  }

  function sendAttachment(kind) {
    if (!activeGroupId) return;
    if (!wsConnected) {
      toast('Not connected to the server — reconnecting… try again in a moment');
      return;
    }
    const label = { IMAGE: 'photo.jpg', PDF: 'document.pdf', DOCUMENT: 'file.docx' }[kind] || 'file';
    const payload = {
      groupId: activeGroupId,
      senderId: currentUser.id,
      senderName: currentUser.name,
      content: label,
      type: kind,
      attachmentName: label,
      replyToId: null,
    };
    wsSend({ type: 'chat.send', payload });
    toast(`${label} sent (demo attachment)`);
  }

  function sendTypingSignal(isTyping) {
    if (!activeGroupId) return;
    wsSend({ type: 'chat.typing', payload: { groupId: activeGroupId, userId: currentUser.id, userName: currentUser.name, isTyping } });
  }

  // =========================================================
  // GROUP INFO PANEL
  // =========================================================
  function openInfoPanel() {
    const group = findGroup(activeGroupId);
    if (!group) return;
    infoPanel.hidden = false;
    appShell.classList.add('with-info');
    renderInfoPanel(group);
  }

  function renderInfoPanel(group) {
    const amAdmin = isGroupAdmin(group, currentUser.id);
    const members = group.memberIds.map(findUser).filter(Boolean);

    infoPanelBody.innerHTML = `
      <div class="info-avatar-lg" style="background:${group.avatarColor}">${group.avatarIcon || '💬'}</div>
      <h2>${escapeHtml(group.name)}</h2>
      <p class="info-desc">${escapeHtml(group.description || 'No description')}</p>

      <div class="info-section">
        <div class="info-section-title">
          <span>${members.length} PARTICIPANTS</span>
          ${amAdmin ? `<button id="addMemberBtn" style="color:var(--accent-c);font-weight:600;">+ Add</button>` : ''}
        </div>
        <div id="memberList"></div>
      </div>

      <div class="info-section" style="padding:8px 0;">
        ${amAdmin ? `<button class="info-action-row danger" id="deleteGroupBtn">🗑 Delete group</button>` : ''}
        <button class="info-action-row danger" id="exitGroupBtn">🚪 Exit group</button>
      </div>
    `;

    const memberListEl = $('memberList');
    memberListEl.innerHTML = members.map(u => {
      const isMemberAdmin = isGroupAdmin(group, u.id);
      const isSelf = u.id === currentUser.id;
      return `
      <div class="member-row" data-uid="${u.id}">
        <span class="avatar" style="background:${u.avatarColor}">${initials(u.name)}</span>
        <div class="member-info">
          <div class="m-name">${escapeHtml(u.name)}${isSelf ? ' (you)' : ''}</div>
          <div class="m-status">${u.status === 'ONLINE' ? 'online' : u.about || u.lastSeen || ''}</div>
        </div>
        ${isMemberAdmin ? '<span class="admin-tag">Group admin</span>' : ''}
        ${(amAdmin && !isSelf) ? `
        <div class="member-row-actions">
          ${isMemberAdmin
            ? `<button data-dismiss-admin="${u.id}">Dismiss admin</button>`
            : `<button data-make-admin="${u.id}">Make admin</button>`}
          <button class="danger" data-remove="${u.id}">Remove</button>
        </div>` : ''}
      </div>`;
    }).join('');

    memberListEl.querySelectorAll('[data-make-admin]').forEach(btn => btn.addEventListener('click', () => promoteMember(btn.dataset.makeAdmin)));
    memberListEl.querySelectorAll('[data-dismiss-admin]').forEach(btn => btn.addEventListener('click', () => demoteMember(btn.dataset.dismissAdmin)));
    memberListEl.querySelectorAll('[data-remove]').forEach(btn => btn.addEventListener('click', () => removeMember(btn.dataset.remove)));

    $('addMemberBtn')?.addEventListener('click', () => openAddMembersModal(group));
    $('deleteGroupBtn')?.addEventListener('click', () => confirmDeleteGroup(group.id));
    $('exitGroupBtn')?.addEventListener('click', () => exitGroup(group.id));
  }

  async function promoteMember(userId) {
    try {
      await Api.makeAdmin(activeGroupId, userId, currentUser.id);
      toast('Member promoted to group admin');
    } catch (err) { toast(err.message || 'Could not promote member'); }
  }

  async function demoteMember(userId) {
    try {
      await Api.dismissAdmin(activeGroupId, userId, currentUser.id);
      toast('Admin rights removed');
    } catch (err) { toast(err.message || 'Could not update admin'); }
  }

  async function removeMember(userId) {
    const u = findUser(userId);
    if (!confirm(`Remove ${u ? u.name : 'this member'} from the group?`)) return;
    try {
      await Api.removeMember(activeGroupId, userId, currentUser.id);
      toast('Member removed');
    } catch (err) { toast(err.message || 'Could not remove member'); }
  }

  async function exitGroup(groupId) {
    if (!confirm('Exit this group?')) return;
    try {
      await Api.leaveGroup(groupId, currentUser.id);
      groups = groups.filter(g => g.id !== groupId);
      closeActiveChat();
      toast('You left the group');
    } catch (err) { toast(err.message || 'Could not exit group'); }
  }

  function openAddMembersModal(group) {
    const candidates = users.filter(u => !group.memberIds.includes(u.id));
    if (!candidates.length) return toast('Everyone is already in this group');

    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal glass-panel">
        <h3>Add members</h3>
        <div class="member-picker" id="addMemberPicker">
          ${candidates.map(u => `<div class="member-chip" data-uid="${u.id}">${escapeHtml(u.name)}</div>`).join('')}
        </div>
        <div class="modal-actions">
          <button class="btn-ghost" id="addMembersCancel">Cancel</button>
          <button class="btn-primary" id="addMembersConfirm" disabled>Add</button>
        </div>
      </div>`;
    document.body.appendChild(overlay);

    const selected = new Set();
    const confirmBtn = overlay.querySelector('#addMembersConfirm');
    overlay.querySelectorAll('.member-chip').forEach(chip => {
      chip.addEventListener('click', () => {
        const uid = chip.dataset.uid;
        if (selected.has(uid)) { selected.delete(uid); chip.classList.remove('selected'); }
        else { selected.add(uid); chip.classList.add('selected'); }
        confirmBtn.disabled = selected.size === 0;
      });
    });
    overlay.querySelector('#addMembersCancel').addEventListener('click', () => overlay.remove());
    confirmBtn.addEventListener('click', async () => {
      try {
        await Api.addMembers(group.id, [...selected], currentUser.id);
        toast('Members added');
        overlay.remove();
      } catch (err) { toast(err.message || 'Could not add members'); }
    });
  }

  // =========================================================
  // NEW GROUP MODAL
  // =========================================================
  function openNewGroupModal() {
    newGroupName.value = '';
    newGroupDesc.value = '';
    memberPicker.innerHTML = users
      .filter(u => u.id !== currentUser.id)
      .map(u => `<div class="member-chip" data-uid="${u.id}">${escapeHtml(u.name)}</div>`)
      .join('');
    memberPicker.querySelectorAll('.member-chip').forEach(chip => {
      chip.addEventListener('click', () => chip.classList.toggle('selected'));
    });
    newGroupOverlay.hidden = false;
  }

  async function submitNewGroup() {
    const name = newGroupName.value.trim();
    if (!name) return toast('Please enter a group name');
    const memberIds = [...memberPicker.querySelectorAll('.member-chip.selected')].map(c => c.dataset.uid);

    const palette = ['#00A884', '#3B82F6', '#8B5CF6', '#F59E0B', '#EC4899', '#10B981'];
    const icons = ['💬', '🎓', '💼', '⚡', '🏠', '☕'];

    try {
      const group = await Api.createGroup({
        name,
        description: newGroupDesc.value.trim(),
        avatarColor: palette[Math.floor(Math.random() * palette.length)],
        avatarIcon: icons[Math.floor(Math.random() * icons.length)],
        memberIds,
        createdBy: currentUser.id,
      });
      groups.push(group);
      newGroupOverlay.hidden = true;
      renderGroupList();
      wsSend({ type: 'subscribe', groupId: group.id });
      toast('Group created');
      openGroup(group.id);
    } catch (err) {
      toast(err.message || 'Could not create group');
    }
  }

  // =========================================================
  // EMOJI / ATTACH
  // =========================================================
  function buildEmojiPicker() {
    emojiPicker.innerHTML = EMOJIS.map(e => `<button type="button">${e}</button>`).join('');
    emojiPicker.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        messageInput.value += btn.textContent;
        messageInput.focus();
      });
    });
  }

  // =========================================================
  // EVENTS
  // =========================================================
  function bindEvents() {
    meAvatarBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleUserSwitchMenu(); });

    document.querySelectorAll('.nav-rail-top .nav-icon').forEach(btn => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.nav-rail-top .nav-icon').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        if (btn.id !== 'navChats') toast('This demo focuses on group chats — that section isn\'t wired up yet');
      });
    });

    themeToggle.addEventListener('click', () => {
      const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
      applyTheme(isDark ? 'light' : 'dark');
    });

    newGroupBtn.addEventListener('click', openNewGroupModal);
    cancelNewGroup.addEventListener('click', () => { newGroupOverlay.hidden = true; });
    confirmNewGroup.addEventListener('click', submitNewGroup);

    searchInput.addEventListener('input', () => {
      searchQuery = searchInput.value.trim();
      renderGroupList();
    });

    backBtn.addEventListener('click', () => {
      sidebar.classList.remove('hidden-mobile');
      chatArea.classList.add('hidden-mobile');
    });

    groupInfoBtn.addEventListener('click', () => {
      if (infoPanel.hidden) openInfoPanel();
      else { infoPanel.hidden = true; appShell.classList.remove('with-info'); }
    });
    chatHeaderInfo.addEventListener('click', openInfoPanel);
    closeInfoBtn.addEventListener('click', () => { infoPanel.hidden = true; appShell.classList.remove('with-info'); });

    searchInChatBtn.addEventListener('click', () => {
      chatSearchBar.hidden = !chatSearchBar.hidden;
      if (!chatSearchBar.hidden) chatSearchInput.focus();
      else { chatSearchQuery = ''; chatSearchInput.value = ''; renderMessages(); }
    });
    chatSearchClose.addEventListener('click', () => {
      chatSearchBar.hidden = true; chatSearchQuery = ''; chatSearchInput.value = ''; renderMessages();
    });
    chatSearchInput.addEventListener('input', () => {
      chatSearchQuery = chatSearchInput.value.trim();
      renderMessages();
    });

    replyPreviewClose.addEventListener('click', () => {
      replyTarget = null;
      replyPreview.hidden = true;
    });

    emojiBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      attachMenu.hidden = true;
      emojiPicker.hidden = !emojiPicker.hidden;
    });
    attachBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      emojiPicker.hidden = true;
      attachMenu.hidden = !attachMenu.hidden;
    });
    document.addEventListener('click', (e) => {
      if (!emojiPicker.contains(e.target) && e.target !== emojiBtn) emojiPicker.hidden = true;
      if (!attachMenu.contains(e.target) && e.target !== attachBtn) attachMenu.hidden = true;
    });
    attachMenu.querySelectorAll('button[data-type]').forEach(btn => {
      btn.addEventListener('click', () => { sendAttachment(btn.dataset.type); attachMenu.hidden = true; });
    });

    messageInput.addEventListener('input', () => {
      messageInput.style.height = 'auto';
      messageInput.style.height = Math.min(messageInput.scrollHeight, 120) + 'px';
      sendTypingSignal(true);
      clearTimeout(typingSendTimer);
      typingSendTimer = setTimeout(() => sendTypingSignal(false), 1500);
    });
    messageInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendCurrentMessage();
      }
    });
    sendBtn.addEventListener('click', sendCurrentMessage);

    window.addEventListener('beforeunload', () => sendPresence('OFFLINE'));
  }

  // =========================================================
  // INIT
  // =========================================================
  async function init() {
    try {
      [users, groups] = await Promise.all([Api.getUsers(), Api.getGroups()]);
    } catch (err) {
      bootLoader.querySelector('p').textContent = 'Could not reach the ChatSphere server. Is the backend running on :5000?';
      return;
    }

    const savedUserId = localStorage.getItem('chatsphere_user');
    currentUser = (savedUserId && findUser(savedUserId)) || users[0];

    const savedTheme = localStorage.getItem('chatsphere_theme') || 'light';
    applyTheme(savedTheme);

    buildEmojiPicker();
    renderMe();
    renderGroupList();
    bindEvents();
    connectWS();

    bootLoader.hidden = true;
    appShell.hidden = false;
  }

  init();
})();