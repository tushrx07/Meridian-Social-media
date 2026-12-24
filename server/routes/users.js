import express from 'express';
import User from '../models/User.js';
import Post from '../models/Post.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';
import { escapeRegex } from '../middleware/security.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();
const PUBLIC_FIELDS = 'name username avatar coverImage headline bio location organization website verified isOnline lastSeen connections createdAt';

router.get('/search', requireAuth, async (req, res) => {
  try {
    const q = escapeRegex((req.query.q || '').trim());
    const filter = q
      ? {
          _id: { $ne: req.user._id },
          $or: [
            { name: { $regex: q, $options: 'i' } },
            { username: { $regex: q, $options: 'i' } },
            { headline: { $regex: q, $options: 'i' } },
            { organization: { $regex: q, $options: 'i' } },
          ],
        }
      : { _id: { $ne: req.user._id } };

    const users = await User.find(filter).select(PUBLIC_FIELDS).limit(20);
    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Search failed' });
  }
});

router.get('/suggested', requireAuth, async (req, res) => {
  try {
    const me = await User.findById(req.user._id);
    const exclude = [
      req.user._id,
      ...(me.connections || []),
      ...(me.incomingRequests || []),
      ...(me.outgoingRequests || []),
    ];

    const users = await User.find({ _id: { $nin: exclude } })
      .select(PUBLIC_FIELDS)
      .sort({ createdAt: -1 })
      .limit(10);

    res.json({ users });
  } catch (err) {
    res.status(500).json({ message: 'Failed to fetch suggestions' });
  }
});

router.get('/network', requireAuth, async (req, res) => {
  try {
    const me = await User.findById(req.user._id)
      .populate('connections', PUBLIC_FIELDS)
      .populate('incomingRequests', PUBLIC_FIELDS)
      .populate('outgoingRequests', PUBLIC_FIELDS);

    res.json({
      connections: me.connections || [],
      incomingRequests: me.incomingRequests || [],
      outgoingRequests: me.outgoingRequests || [],
    });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load network' });
  }
});

router.put(
  '/profile',
  requireAuth,
  upload.fields([
    { name: 'avatar', maxCount: 1 },
    { name: 'coverImage', maxCount: 1 },
  ]),
  async (req, res) => {
    try {
      const allowed = ['name', 'headline', 'bio', 'location', 'organization', 'website'];
      const updates = {};
      for (const field of allowed) {
        if (typeof req.body[field] === 'string') {
          updates[field] = req.body[field].trim();
        }
      }

      if (req.files?.avatar?.[0]) {
        updates.avatar = `/uploads/${req.files.avatar[0].filename}`;
      }
      if (req.files?.coverImage?.[0]) {
        updates.coverImage = `/uploads/${req.files.coverImage[0].filename}`;
      }

      const updated = await User.findByIdAndUpdate(req.user._id, updates, {
        new: true,
        runValidators: true,
      }).select('-password');

      res.json({ user: updated });
    } catch (err) {
      res.status(500).json({ message: err.message || 'Profile update failed' });
    }
  }
);

router.get('/:username', requireAuth, async (req, res) => {
  try {
    const user = await User.findOne({ username: req.params.username.toLowerCase() })
      .select(PUBLIC_FIELDS)
      .populate('connections', 'name username avatar headline verified isOnline');

    if (!user) return res.status(404).json({ message: 'Member not found' });

    const posts = await Post.find({ author: user._id })
      .sort({ createdAt: -1 })
      .populate('author', 'name username avatar headline verified')
      .populate('comments.author', 'name username avatar headline verified');

    const me = await User.findById(req.user._id);
    let relation = 'none';
    if (user._id.equals(req.user._id)) relation = 'self';
    else if (me.connections.some((id) => id.equals(user._id))) relation = 'connected';
    else if (me.outgoingRequests.some((id) => id.equals(user._id))) relation = 'outgoing';
    else if (me.incomingRequests.some((id) => id.equals(user._id))) relation = 'incoming';

    res.json({ user, posts, relation });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load profile' });
  }
});

router.post('/:id/connect', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    if (targetId === req.user._id.toString()) {
      return res.status(400).json({ message: 'Cannot connect with yourself' });
    }

    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId),
    ]);
    if (!target) return res.status(404).json({ message: 'Member not found' });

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
  } catch (err) {
    res.status(500).json({ message: 'Failed to send request' });
  }
});

router.post('/:id/accept', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    const [me, target] = await Promise.all([
      User.findById(req.user._id),
      User.findById(targetId),
    ]);
    if (!target) return res.status(404).json({ message: 'Member not found' });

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
  } catch (err) {
    res.status(500).json({ message: 'Failed to accept request' });
  }
});

router.post('/:id/decline', requireAuth, async (req, res) => {
  try {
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
  } catch (err) {
    res.status(500).json({ message: 'Failed to decline request' });
  }
});

router.delete('/:id/disconnect', requireAuth, async (req, res) => {
  try {
    const targetId = req.params.id;
    await Promise.all([
      User.findByIdAndUpdate(req.user._id, { $pull: { connections: targetId } }),
      User.findByIdAndUpdate(targetId, { $pull: { connections: req.user._id } }),
    ]);
    res.json({ status: 'none' });
  } catch (err) {
    res.status(500).json({ message: 'Failed to remove connection' });
  }
});

export default router;
