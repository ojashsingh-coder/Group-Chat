/**
 * Preloads the store with sample users, groups and 100+ realistic messages
 * so the UI never looks empty when the app first boots.
 *
 * Developed by Ojash Singh
 */

const { v4: uuidv4 } = require('uuid');
const store = require('./store');

function seedUsers() {
  const list = [
    { id: 'u-ojash', name: 'Ojash Singh', avatarColor: '#8B5CF6', status: 'ONLINE', lastSeen: 'online', admin: true, about: 'Developed by Ojash Singh 🚀' },
    { id: 'u-rahul', name: 'Rahul Sharma', avatarColor: '#3B82F6', status: 'ONLINE', lastSeen: 'online', admin: false, about: 'Busy coding...' },
    { id: 'u-priya', name: 'Priya Verma', avatarColor: '#EC4899', status: 'OFFLINE', lastSeen: '5 mins ago', admin: false, about: 'Available after 6 PM' },
    { id: 'u-arjun', name: 'Arjun Singh', avatarColor: '#10B981', status: 'ONLINE', lastSeen: 'online', admin: false, about: 'At the library' },
    { id: 'u-sneha', name: 'Sneha Gupta', avatarColor: '#F59E0B', status: 'AWAY', lastSeen: '12 mins ago', admin: false, about: 'In a meeting' },
    { id: 'u-aman', name: 'Aman Tiwari', avatarColor: '#06B6D4', status: 'ONLINE', lastSeen: 'online', admin: false, about: 'Preparing for placements' },
    { id: 'u-neha', name: 'Neha Yadav', avatarColor: '#F43F5E', status: 'OFFLINE', lastSeen: '1 hour ago', admin: false, about: 'Sleeping 😴' },
    { id: 'u-rohan', name: 'Rohan Patel', avatarColor: '#6366F1', status: 'ONLINE', lastSeen: 'online', admin: false, about: "Let's build something!" },
  ];
  list.forEach(u => store.users.set(u.id, u));
}

function seedGroups() {
  const list = [
    {
      id: 'g-cse4', name: 'BTech CSE 4th Sem', description: 'Class discussions & assignment help',
      avatarColor: '#8B5CF6', avatarIcon: '🎓',
      memberIds: ['u-ojash', 'u-rahul', 'u-priya', 'u-arjun', 'u-sneha', 'u-aman', 'u-neha', 'u-rohan'],
      adminIds: ['u-ojash'],
      createdBy: 'u-ojash', unreadCount: 0, lastMessagePreview: '', lastMessageTime: '',
    },
    {
      id: 'g-placement', name: 'Placement Cell', description: 'Placement drives, resources & updates',
      avatarColor: '#3B82F6', avatarIcon: '💼',
      memberIds: ['u-ojash', 'u-rahul', 'u-priya', 'u-aman', 'u-rohan'],
      adminIds: ['u-ojash'],
      createdBy: 'u-ojash', unreadCount: 0, lastMessagePreview: '', lastMessageTime: '',
    },
    {
      id: 'g-java', name: 'Java Developers', description: 'Everything Java, Spring Boot & backend dev',
      avatarColor: '#F59E0B', avatarIcon: '☕',
      memberIds: ['u-ojash', 'u-arjun', 'u-sneha', 'u-rohan'],
      adminIds: ['u-ojash'],
      createdBy: 'u-ojash', unreadCount: 0, lastMessagePreview: '', lastMessageTime: '',
    },
    {
      id: 'g-srmu', name: 'SRMU Friends', description: 'Just for fun and hostel life',
      avatarColor: '#EC4899', avatarIcon: '🏠',
      memberIds: ['u-ojash', 'u-rahul', 'u-priya', 'u-neha', 'u-sneha'],
      adminIds: ['u-ojash'],
      createdBy: 'u-ojash', unreadCount: 0, lastMessagePreview: '', lastMessageTime: '',
    },
    {
      id: 'g-alpha', name: 'Project Team Alpha', description: 'Final year major project coordination',
      avatarColor: '#10B981', avatarIcon: '⚡',
      memberIds: ['u-ojash', 'u-arjun', 'u-aman', 'u-rohan', 'u-neha'],
      adminIds: ['u-ojash'],
      createdBy: 'u-ojash', unreadCount: 0, lastMessagePreview: '', lastMessageTime: '',
    },
  ];
  list.forEach(g => store.groups.set(g.id, g));
}

function seedConversation(groupId, convo) {
  const start = Date.now() - 2 * 24 * 60 * 60 * 1000; // 2 days ago
  convo.forEach(([senderId, text], i) => {
    const sender = store.findUser(senderId);
    const ts = new Date(start + i * 7 * 60 * 1000).toISOString();

    const message = {
      id: uuidv4(),
      groupId,
      senderId,
      senderName: sender ? sender.name : 'Unknown',
      content: text,
      type: 'TEXT',
      attachmentName: null,
      timestamp: ts,
      status: 'READ',
      replyToId: null,
      edited: false,
      deleted: false,
    };
    store.addMessage(message);

    const group = store.findGroup(groupId);
    if (group) {
      group.lastMessagePreview = (sender ? sender.name + ': ' : '') + text;
      group.lastMessageTime = ts;
    }
  });
}

function seedMessages() {
  seedConversation('g-cse4', [
    ['u-rahul', 'Has anyone completed the assignment?'],
    ['u-priya', 'Yes, I uploaded it yesterday.'],
    ['u-ojash', 'Great work everyone.'],
    ['u-aman', 'Meeting at 4 PM.'],
    ['u-arjun', 'Which subject is the assignment for?'],
    ['u-rahul', 'DBMS unit 3, normalization questions.'],
    ['u-sneha', "I'm stuck on the 3NF example, can someone explain?"],
    ['u-arjun', "Sure, I'll share my notes in a bit."],
    ['u-rohan', 'Is the DBMS exam postponed or is it still on Monday?'],
    ['u-ojash', 'Still on Monday as per the notice board.'],
    ['u-neha', "Can someone share today's OS lecture slides?"],
    ['u-priya', 'Uploading them now, give me 5 mins.'],
    ['u-priya', 'Done, check the group files.'],
    ['u-neha', 'Thanks a lot!'],
    ['u-aman', "Guys don't forget the lab record submission tomorrow."],
    ['u-rahul', 'Oh no I completely forgot about that.'],
    ['u-sneha', "Same here, let's finish it tonight."],
    ['u-arjun', "I'll be online till midnight if anyone needs help."],
    ['u-ojash', "Appreciate it Arjun, you're a lifesaver."],
    ['u-rohan', 'Can we form a study group for the internals?'],
    ['u-priya', "Great idea, let's meet in the library at 5."],
    ['u-neha', 'Count me in.'],
    ['u-aman', "Same, I'll bring my notes."],
    ['u-ojash', 'Perfect, see everyone at 5 in the library.'],
  ]);

  seedConversation('g-placement', [
    ['u-rahul', 'TCS is coming for campus placement next week.'],
    ['u-aman', "Finally! I've been waiting for this."],
    ['u-priya', "What's the eligibility criteria this time?"],
    ['u-ojash', '60% throughout, no active backlogs.'],
    ['u-rohan', 'Anyone has the previous year aptitude papers?'],
    ['u-aman', "Yes, I'll share the drive link."],
    ['u-aman', 'https://drive.google.com/placement-prep (sample link)'],
    ['u-rahul', 'Thanks Aman, appreciate it.'],
    ['u-priya', 'Is there a mock interview session planned?'],
    ['u-ojash', 'Yes, this Saturday at 10 AM in seminar hall.'],
    ['u-rohan', "I'll register right away."],
    ['u-aman', 'Make sure your resumes are updated before that.'],
    ['u-priya', 'Can someone review my resume before Saturday?'],
    ['u-ojash', "Send it here, I'll go through it tonight."],
    ['u-rahul', "Also don't forget to carry your ID cards for the drive."],
    ['u-rohan', 'Good reminder, thanks!'],
    ['u-aman', 'HR round questions are usually about your projects, be ready.'],
    ['u-priya', 'Should we prepare a short intro too?'],
    ['u-ojash', 'Yes, 30 second self-intro is always asked first.'],
    ['u-rahul', "Let's practice that in tomorrow's meet."],
  ]);

  seedConversation('g-java', [
    ['u-arjun', 'Guys, Spring Boot 3.2 dropped some nice updates.'],
    ['u-rohan', 'Yeah I saw virtual threads support, pretty exciting.'],
    ['u-sneha', 'Has anyone tried WebSockets for chat apps?'],
    ['u-ojash', 'Yes, actually building one right now for my college project!'],
    ['u-arjun', "That sounds awesome, what's the tech stack?"],
    ['u-ojash', 'Express backend, plain HTML/CSS/JS frontend, WebSockets for real-time.'],
    ['u-rohan', 'No React? Respect for going vanilla JS.'],
    ['u-ojash', 'Wanted to keep it simple and understand the fundamentals.'],
    ['u-sneha', "Can you share the folder structure once you're done?"],
    ['u-ojash', 'Of course, will post it here.'],
    ['u-arjun', 'Are you using a database or an in-memory store?'],
    ['u-ojash', 'In-memory for now, keeps things lightweight for a demo.'],
    ['u-rohan', 'Makes sense, no DB setup headaches.'],
    ['u-sneha', 'What about handling typing indicators?'],
    ['u-ojash', 'Broadcasting a small typing event over the same WebSocket connection.'],
    ['u-arjun', 'Neat approach, simple and effective.'],
    ['u-rohan', 'Looking forward to seeing the final UI.'],
    ['u-ojash', "It's got glassmorphism, gradients, dark mode, the works."],
  ]);

  seedConversation('g-srmu', [
    ['u-neha', 'Guys hostel mess food today was actually good lol.'],
    ['u-rahul', 'Wait really? What did they make?'],
    ['u-neha', 'Chole bhature, finally something decent.'],
    ['u-priya', "I'm coming down right now."],
    ['u-sneha', 'Save some for me too!'],
    ['u-ojash', "Movie night this weekend? Been a while since we hung out."],
    ['u-rahul', "I'm in, what are we watching?"],
    ['u-priya', "Let's vote, I'll create a poll."],
    ['u-neha', 'Something light, we all need to relax after exams.'],
    ['u-sneha', 'Agreed, no horror movies this time please.'],
    ['u-ojash', 'Haha noted, comedy it is then.'],
    ['u-rahul', 'Can we also order pizza for movie night?'],
    ['u-priya', "Obviously, movie night without pizza isn't movie night."],
    ['u-neha', 'True words.'],
    ['u-sneha', "I'll bring some snacks too."],
    ['u-ojash', "Perfect, let's meet in the common room at 8 PM Saturday."],
    ['u-rahul', 'Should we invite the juniors from the next block too?'],
    ['u-priya', 'Sure, more the merrier!'],
    ['u-neha', "I'll message them right now."],
  ]);

  seedConversation('g-alpha', [
    ['u-arjun', "Team, let's finalize our major project topic this week."],
    ['u-aman', 'I still think the chat app idea is solid.'],
    ['u-rohan', 'Agreed, it covers backend, frontend and real-time systems.'],
    ['u-neha', 'What about the report structure and deadlines?'],
    ['u-ojash', "I'll draft a timeline and share it by tonight."],
    ['u-arjun', 'Sounds good, we should also assign modules.'],
    ['u-aman', 'I can handle the REST API and data layer.'],
    ['u-rohan', "I'll take care of the WebSocket real-time messaging."],
    ['u-neha', "I'll design the UI and handle the CSS animations."],
    ['u-ojash', "I'll integrate everything and prepare the final documentation."],
    ['u-arjun', "Great division of work, let's sync every Sunday."],
    ['u-aman', 'Should we use Git for version control?'],
    ['u-ojash', "Yes, I'll create the repo and add everyone as collaborators."],
    ['u-rohan', "Perfect, let's push our first commit by tomorrow."],
    ['u-neha', 'Excited to see this come together!'],
    ['u-ojash', 'Same here, this is going to look great on our resumes.'],
    ['u-arjun', "Let's also add tests before the final submission."],
    ['u-aman', "Good call, I'll write tests for the API layer."],
    ['u-rohan', "I'll test the WebSocket reconnect logic thoroughly."],
  ]);
}

function seed() {
  seedUsers();
  seedGroups();
  seedMessages();
}

module.exports = { seed };