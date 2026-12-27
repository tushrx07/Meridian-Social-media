import 'dotenv/config';
import path from 'path';
import { fileURLToPath } from 'url';
import { connectDB, disconnectDB } from './config/db.js';
import User from './models/User.js';
import Post from './models/Post.js';
import Story from './models/Story.js';
import Conversation from './models/Conversation.js';
import Message from './models/Message.js';
import Notification from './models/Notification.js';

export async function seedDatabase({ silent = false } = {}) {

  await Promise.all([
    User.deleteMany({}),
    Post.deleteMany({}),
    Story.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    Notification.deleteMany({}),
  ]);

  const members = await User.create([
    {
      name: 'Tushar Singh',
      username: 'tushar',
      email: 'tushar@meridian.org',
      password: 'password123',
      headline: 'Full-Stack Architect & Founder',
      organization: 'Meridian Labs',
      location: 'Lucknow, India',
      bio: 'Building refined full-stack software, real-time systems, and high-craft digital architecture.',
      verified: true,
    },
    {
      name: 'Aarav Mehta',
      username: 'aarav.mehta',
      email: 'aarav@meridian.org',
      password: 'password123',
      headline: 'Principal Systems Engineer',
      organization: 'Northstar Infrastructure',
      location: 'Bengaluru, India',
      bio: 'Distributed databases, low-latency WebSockets, and resilient cloud design.',
      verified: true,
    },
    {
      name: 'Ananya Kapoor',
      username: 'ananya.k',
      email: 'ananya@meridian.org',
      password: 'password123',
      headline: 'Editorial Design Director',
      organization: 'Atelier Verve',
      location: 'New Delhi, India',
      bio: 'Typography, motion choreography, and institutional brand systems.',
      verified: true,
    },
    {
      name: 'Rohan Verma',
      username: 'rohan.verma',
      email: 'rohan@meridian.org',
      password: 'password123',
      headline: 'Product Strategist',
      organization: 'Cairn Advisory',
      location: 'Mumbai, India',
      bio: 'Helping founders ship calm, trustworthy products people return to daily.',
      verified: false,
    },
    {
      name: 'Meera Nair',
      username: 'meera.nair',
      email: 'meera@meridian.org',
      password: 'password123',
      headline: 'Policy & Research Fellow',
      organization: 'Civic Institute',
      location: 'Hyderabad, India',
      bio: 'Digital public infrastructure, open standards, and civic technology.',
      verified: true,
    },
  ]);

  const [tushar, aarav, ananya, rohan, meera] = members;

  // Connect Tushar with Aarav, Ananya, and Rohan; Meera sends an incoming request
  tushar.connections = [aarav._id, ananya._id, rohan._id];
  tushar.incomingRequests = [meera._id];
  aarav.connections = [tushar._id, ananya._id];
  ananya.connections = [tushar._id, aarav._id];
  rohan.connections = [tushar._id];
  meera.outgoingRequests = [tushar._id];

  await Promise.all(members.map((m) => m.save()));

  const posts = await Post.create([
    {
      author: ananya._id,
      category: 'Analysis',
      content:
        'Great interfaces feel like a well-typeset broadsheet rather than a neon billboard. When typography carries hierarchy and motion responds with physical weight, every interaction earns trust. #design #typography #architecture',
      tags: ['design', 'typography', 'architecture'],
      reactions: [
        { user: tushar._id, type: 'endorse' },
        { user: aarav._id, type: 'insightful' },
      ],
      comments: [
        {
          author: aarav._id,
          text: 'Agreed. Sub-150ms transitions paired with crisp hairline borders make complex data effortless to scan.',
        },
      ],
    },
    {
      author: aarav._id,
      category: 'Milestone',
      content:
        'Just benchmarked our Socket.IO presence layer against MongoDB Atlas M0: under 45ms round-trip for live typing indicators, read receipts, and multi-window sync. Real-time messaging feels instant when state stays lean. #mongodb #socketio #engineering',
      tags: ['mongodb', 'socketio', 'engineering'],
      reactions: [
        { user: ananya._id, type: 'applaud' },
        { user: rohan._id, type: 'insightful' },
      ],
      comments: [],
    },
    {
      author: tushar._id,
      category: 'Dispatch',
      content:
        'Welcome to Meridian — an official, editorial-grade social network with live real-time messaging, persistent MongoDB collections, and GSAP + Framer Motion choreography. Open the bottom-right Messenger tray or visit Messages to test live chat.',
      tags: ['meridian', 'launch'],
      reactions: [
        { user: aarav._id, type: 'applaud' },
        { user: ananya._id, type: 'endorse' },
        { user: rohan._id, type: 'endorse' },
      ],
      comments: [
        {
          author: ananya._id,
          text: 'The Oxford Navy and Archival Ivory palette looks sharp. Excited to build here.',
        },
      ],
    },
    {
      author: rohan._id,
      category: 'Dialogue',
      content:
        'Question for the room: what makes you actually reply to a message immediately versus muting a thread? For me it is clean context—knowing who is online, seeing read receipts, and not losing my place in the feed. #product #messaging',
      tags: ['product', 'messaging'],
      reactions: [{ user: meera._id, type: 'insightful' }],
      comments: [],
    },
  ]);

  await Story.create([
    {
      author: tushar._id,
      caption: 'Meridian v1.0 is live on MongoDB Atlas with real-time Socket.IO messaging.',
      backdrop: '#10233E',
    },
    {
      author: ananya._id,
      caption: 'New editorial grid studies — warm alabaster, brass hairlines, zero clutter.',
      backdrop: '#234E52',
    },
    {
      author: aarav._id,
      caption: 'Zero-latency presence & read receipts online across all active sessions.',
      backdrop: '#3B2820',
    },
  ]);

  const conv1 = await Conversation.create({
    participants: [tushar._id, ananya._id],
    lastMessageAt: new Date(),
  });

  const m1 = await Message.create({
    conversation: conv1._id,
    sender: ananya._id,
    recipient: tushar._id,
    text: 'Hey Tushar! The new Oxford Navy & Brass palette is live — try opening a second browser window as aarav@meridian.org to test real-time typing and read receipts.',
    readBy: [ananya._id],
    deliveredTo: [ananya._id, tushar._id],
  });

  conv1.lastMessage = m1._id;
  conv1.lastMessageAt = m1.createdAt;
  await conv1.save();

  const conv2 = await Conversation.create({
    participants: [tushar._id, aarav._id],
    lastMessageAt: new Date(Date.now() - 1000 * 60 * 15),
  });

  const m2 = await Message.create({
    conversation: conv2._id,
    sender: aarav._id,
    recipient: tushar._id,
    text: 'MongoDB Atlas cluster is connected cleanly. Ping me whenever you want to review the Socket.IO room events.',
    readBy: [aarav._id, tushar._id],
    deliveredTo: [aarav._id, tushar._id],
  });

  conv2.lastMessage = m2._id;
  conv2.lastMessageAt = m2.createdAt;
  await conv2.save();

  await Notification.create([
    {
      recipient: tushar._id,
      actor: meera._id,
      type: 'connection_request',
      message: 'Meera Nair sent you a connection invitation.',
    },
    {
      recipient: tushar._id,
      actor: ananya._id,
      type: 'comment',
      post: posts[2]._id,
      message: 'Ananya Kapoor commented on your dispatch.',
    },
  ]);

  if (!silent) {
    console.log('[Seed] Meridian database populated successfully.');
    console.log('[Seed] Demo Login 1: tushar@meridian.org / password123');
    console.log('[Seed] Demo Login 2: aarav@meridian.org / password123');
  }
}

const isDirectRun =
  process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url);

if (isDirectRun) {
  connectDB()
    .then(() => seedDatabase())
    .then(() => disconnectDB())
    .then(() => process.exit(0))
    .catch((err) => {
      console.error('[Seed] Failed:', err);
      process.exit(1);
    });
}
