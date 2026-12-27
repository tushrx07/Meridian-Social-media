import express from 'express';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { escapeRegex } from '../middleware/security.js';
import { upload, verifyUploadedMedia, getUploadedUrl } from '../middleware/upload.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const router = express.Router();
const PUBLIC_FIELDS =
  'name username avatar coverImage headline bio location organization website verified isPrivate isOnline lastSeen connections createdAt';
const USERNAME_RE = /^[a-z0-9_.-]{3,30}$/;

function sanitizeWebsite(raw = '') {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^[a-z0-9.-]+\.[a-z]{2,}/i.test(trimmed)) return `https://${trimmed}`;
  return '';
}

router.get(
  '/search',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const q = escapeRegex((req.query.q || '').trim());
    const baseFilter = req.user ? { _id: { $ne: req.user._id } } : {};
    const filter = q
      ? {
          ...baseFilter,
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { username: { $regex: q, $options: 'i' } },
            { headline: { $regex: q, $options: 'i' } },
            { organization: { $regex: q, $options: 'i' } },
          ],
        }
      : baseFilter;

    const users = await User.find(filter).select(PUBLIC_FIELDS).limit(20);
    res.json({ users });
  })
);

router.get(
  '/suggested',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!req.user) {
      const users = await User.find({})
        .select(PUBLIC_FIELDS)
        .sort({ createdAt: -1 })
        .limit(10)
        .lean();
      return res.json({ users: users.map((u) => ({ ...u, mutualCount: 0 })) });
    }

    const me = await User.findById(req.user._id).select('connections incomingRequests outgoingRequests');
    const myConnSet = new Set((me.connections || []).map((id) => String(id)));
    const exclude = [
      req.user._id,
      ...(me.connections || []),
      ...(me.incomingRequests || []),
      ...(me.outgoingRequests || []),
    ];

    const candidates = await User.find({ _id: { $nin: exclude } })
      .select(PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const users = candidates
      .map((u) => {
        const mutualCount = (u.connections || []).filter((id) => myConnSet.has(String(id))).length;
        return { ...u, mutualCount };
      })
      .sort((a, b) => b.mutualCount - a.mutualCount || new Date(b.createdAt) - new Date(a.createdAt))
      .slice(0, 10);

    res.json({ users });
  })
);

router.get(
  '/network',
  requireAuth,
  asyncHandler(async (req, res) => {
    const me = await User.findById(req.user._id)
      .populate('connections', PUBLIC_FIELDS)
      .populate('incomingRequests', PUBLIC_FIELDS)
      .populate('outgoingRequests', PUBLIC_FIELDS);

    res.json({
      connections: me.connections || [],
      incomingRequests: me.incomingRequests || [],
      outgoingRequests: me.outgoingRequests || [],
    });
  })
);

router.put(
  '/profile',
  requireAuth,
  upload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  verifyUploadedMedia(),
  asyncHandler(async (req, res) => {
    const allowed = ['name', 'headline', 'bio', 'location', 'organization'];
    const updates = {};
    for (const field of allowed) {
      if (typeof req.body[field] === 'string') {
        updates[field] = req.body[field].trim();
      }
    }

    if (typeof req.body.name === 'string' && !updates.name) {
      throw new AppError(400, 'INVALID_NAME', 'Display name cannot be empty.');
    }

    if (typeof req.body.website === 'string') {
      updates.website = sanitizeWebsite(req.body.website);
    }

    if (typeof req.body.username === 'string') {
      const nextUsername = req.body.username.trim().toLowerCase();
      if (!USERNAME_RE.test(nextUsername)) {
        throw new AppError(
          400,
          'INVALID_USERNAME',
          'Username must be 3–30 characters (letters, numbers, _, ., -).'
        );
      }
      if (nextUsername !== req.user.username) {
        const exists = await User.findOne({ username: nextUsername, _id: { $ne: req.user._id } });
        if (exists) {
          throw new AppError(409, 'USERNAME_TAKEN', 'That username is already taken.');
        }
        updates.username = nextUsername;
      }
    }

    if (req.body.isPrivate === 'true' || req.body.isPrivate === true) {
      updates.isPrivate = true;
    } else if (req.body.isPrivate === 'false' || req.body.isPrivate === false) {
      updates.isPrivate = false;
    }

    if (req.body.removeAvatar === 'true') {
      updates.avatar = '';
    }
    if (req.body.removeCover === 'true') {
      updates.coverImage = '';
    }

    if (req.files?.avatar?.[0]) {
      updates.avatar = getUploadedUrl(req.files.avatar[0]);
    }
    if (req.files?.coverImage?.[0]) {
      updates.coverImage = getUploadedUrl(req.files.coverImage[0]);
    }

    const updated = await User.findByIdAndUpdate(req.user._id, updates, {
      new: true,
      runValidators: true,
    }).select('-password');

    res.json({ user: updated });
  })
);

router.get(
  '/:username/connections',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ username: req.params.username.toLowerCase() })
      .select('connections isPrivate')
      .populate('connections', 'name username avatar headline verified isOnline');

    if (!user) throw new AppError(404, 'NOT_FOUND', 'Member not found');

    const me = req.user
      ? await User.findById(req.user._id).select('connections outgoingRequests incomingRequests')
      : null;
    const isSelf = Boolean(req.user && user._id.equals(req.user._id));
    const isConnected = Boolean(me && me.connections.some((id) => id.equals(user._id)));

    if (user.isPrivate && !isSelf && !isConnected) {
      return res.json({ connections: [], privateLocked: true });
    }

    const q = (req.query.q || '').trim().toLowerCase();
    const myConnSet = new Set((me?.connections || []).map((id) => String(id)));
    const myOutSet = new Set((me?.outgoingRequests || []).map((id) => String(id)));
    const myInSet = new Set((me?.incomingRequests || []).map((id) => String(id)));

    const connections = (user.connections || [])
      .filter((c) => {
        if (!q) return true;
        return (
          c.name?.toLowerCase().includes(q) ||
          c.username?.toLowerCase().includes(q) ||
          c.headline?.toLowerCase().includes(q)
        );
      })
      .map((c) => {
        const idStr = String(c._id);
        let relation = 'none';
        if (req.user && idStr === String(req.user._id)) relation = 'self';
        else if (myConnSet.has(idStr)) relation = 'connected';
        else if (myOutSet.has(idStr)) relation = 'outgoing';
        else if (myInSet.has(idStr)) relation = 'incoming';
        return { ...c.toObject(), relation };
      });

    res.json({ connections, privateLocked: false });
  })
);

router.get(
  '/:username/tagged',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ username: req.params.username.toLowerCase() }).select(
      '_id isPrivate'
    );
    if (!user) throw new AppError(404, 'NOT_FOUND', 'Member not found');

    const me = req.user ? await User.findById(req.user._id).select('connections') : null;
    const isSelf = Boolean(req.user && user._id.equals(req.user._id));
    const isConnected = Boolean(me && me.connections.some((id) => id.equals(user._id)));

    if (user.isPrivate && !isSelf && !isConnected) {
      return res.json({ posts: [], privateLocked: true });
    }

    const posts = await Post.find({ mentions: user._id, archivedAt: null })
      .sort({ createdAt: -1 })
      .populate('author', 'name username avatar headline verified')
      .populate('comments.author', 'name username avatar headline verified');

    res.json({ posts, privateLocked: false });
  })
);

router.get(
  '/:username',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findOne({ username: req.params.username.toLowerCase() }).select(
      PUBLIC_FIELDS
    );

    if (!user) throw new AppError(404, 'NOT_FOUND', 'Member not found');

    const me = req.user
      ? await User.findById(req.user._id).select('connections outgoingRequests incomingRequests')
      : null;

    let relation = 'none';
    if (req.user && user._id.equals(req.user._id)) relation = 'self';
    else if (me?.connections.some((id) => id.equals(user._id))) relation = 'connected';
    else if (me?.outgoingRequests.some((id) => id.equals(user._id))) relation = 'outgoing';
    else if (me?.incomingRequests.some((id) => id.equals(user._id))) relation = 'incoming';

    const myConnSet = new Set((me?.connections || []).map((id) => String(id)));
    const mutualCount =
      !req.user || relation === 'self'
        ? 0
        : (user.connections || []).filter((id) => myConnSet.has(String(id))).length;

    const privateLocked = Boolean(user.isPrivate && relation !== 'self' && relation !== 'connected');
    const postFilter = { author: user._id, archivedAt: null };
    const postCount = await Post.countDocuments(postFilter);

    const posts = privateLocked
      ? []
      : await Post.find(postFilter)
          .sort({ pinned: -1, createdAt: -1 })
          .populate('author', 'name username avatar headline verified')
          .populate('comments.author', 'name username avatar headline verified');

    res.json({
      user: {
        ...user.toObject(),
        connectionsCount: (user.connections || []).length,
      },
      posts,
      postCount,
      relation,
      mutualCount,
      privateLocked,
    });
  })
);

router.post(
  '/:id/connect',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    if (targetId === req.user._id.toString()) {
      throw new AppError(400, 'INVALID_ACTION', 'Cannot connect with yourself');
    }

    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId),
    ]);
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Member not found');

    if (me.connections.some((id) => id.equals(target._id))) {
      return res.json({ status: 'connected' });
    }

    if (!me.outgoingRequests.some((id) => id.equals(target._id))) {
      me.outgoingRequests.push(target._id);
    }
    if (!target.incomingRequests.some((id) => id.equals(me._id))) {
      target.incomingRequests.push(me._id);
    }

    await Promise.all([me.save(), target.save()]);

    const notif = await Notification.create({
      recipient: target._id,
      actor: me._id,
      type: 'connection_request',
      message: `${me.name} sent you a connection invitation.`,
    });
    const populated = await notif.populate('actor', 'name username avatar headline');
    req.app.get('emitToUser')?.(target._id.toString(), 'notification:new', populated);

    res.json({ status: 'outgoing' });
  })
);

router.post(
  '/:id/accept',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId),
    ]);
    if (!target) throw new AppError(404, 'NOT_FOUND', 'Member not found');

    me.incomingRequests = me.incomingRequests.filter((id) => !id.equals(target._id));
    target.outgoingRequests = target.outgoingRequests.filter((id) => !id.equals(me._id));

    if (!me.connections.some((id) => id.equals(target._id))) {
      me.connections.push(target._id);
    }
    if (!target.connections.some((id) => id.equals(me._id))) {
      target.connections.push(me._id);
    }

    await Promise.all([me.save(), target.save()]);

    const notif = await Notification.create({
      recipient: target._id,
      actor: me._id,
      type: 'connection_accepted',
      message: `${me.name} accepted your connection invitation.`,
    });
    const populated = await notif.populate('actor', 'name username avatar headline');
    req.app.get('emitToUser')?.(target._id.toString(), 'notification:new', populated);

    res.json({ status: 'connected' });
  })
);

router.post(
  '/:id/decline',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    await Promise.all([
      User.findByIdAndUpdate(req.user._id, {
        $pull: { incomingRequests: targetId, outgoingRequests: targetId },
      }),
      User.findByIdAndUpdate(targetId, {
        $pull: { incomingRequests: req.user._id, outgoingRequests: req.user._id },
      }),
    ]);
    res.json({ status: 'none' });
  })
);

router.delete(
  '/:id/disconnect',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.id;
    await Promise.all([
      User.findByIdAndUpdate(req.user._id, { $pull: { connections: targetId } }),
      User.findByIdAndUpdate(targetId, { $pull: { connections: req.user._id } }),
    ]);
    res.json({ status: 'none' });
  })
);

export default router;
