import express from 'express';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth } from '../middleware/auth.js';
import { escapeRegex } from '../middleware/security.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

const AUTHOR_FIELDS = 'name username avatar headline organization verified isOnline';

async function populatePost(query) {
  return query
    .populate('author', AUTHOR_FIELDS)
    .populate('comments.author', 'name username avatar headline verified');
}

router.get('/', requireAuth, async (req, res) => {
  try {
    const { filter = 'all', page = 1, limit = 15, q = '' } = req.query;
    const skip = (Number(page) - 1) * Number(limit);
    const me = await User.findById(req.user._id);

    const criteria = {};
    if (filter === 'following') {
      criteria.author = { $in: [req.user._id, ...(me.connections || [])] };
    } else if (filter === 'saved') {
      criteria._id = { $in: me.savedPosts || [] };
    } else if (filter === 'media') {
      criteria.image = { $ne: '' };
    }

    if (q.trim()) {
      const safeQ = escapeRegex(q.trim());
      criteria.$or = [
        { content: { $regex: safeQ, $options: 'i' } },
        { tags: { $regex: safeQ, $options: 'i' } },
        { category: { $regex: safeQ, $options: 'i' } },
      ];
    }

    const posts = await populatePost(
      Post.find(criteria).sort({ createdAt: -1 }).skip(skip).limit(Number(limit))
    );

    res.json({ posts, savedIds: (me.savedPosts || []).map((id) => id.toString()) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load feed' });
  }
});

router.post('/', requireAuth, upload.single('image'), async (req, res) => {
  try {
    const content = (req.body.content || '').trim();
    const category = req.body.category || 'Dispatch';
    const image = req.file ? `/uploads/${req.file.filename}` : '';

    if (!content && !image) {
      return res.status(400).json({ message: 'Add written copy or an image before publishing' });
    }

    const tags = Array.from(
      new Set((content.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1).toLowerCase()))
    );

    const created = await Post.create({
      author: req.user._id,
      content,
      category,
      image,
      tags,
    });

    const post = await populatePost(Post.findById(created._id));
    req.app.get('io')?.emit('post:created', post);

    res.status(201).json({ post });
  } catch (err) {
    res.status(500).json({ message: err.message || 'Failed to publish post' });
  }
});

router.delete('/:id', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });
    if (!post.author.equals(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to delete this post' });
    }

    await post.deleteOne();
    res.json({ ok: true, id: req.params.id });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete post' });
  }
});

router.post('/:id/react', requireAuth, async (req, res) => {
  try {
    const { type = 'endorse' } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const existingIdx = post.reactions.findIndex((r) => r.user.equals(req.user._id));
    let added = false;

    if (existingIdx >= 0) {
      if (post.reactions[existingIdx].type === type) {
        post.reactions.splice(existingIdx, 1);
      } else {
        post.reactions[existingIdx].type = type;
        added = true;
      }
    } else {
      post.reactions.push({ user: req.user._id, type });
      added = true;
    }

    await post.save();
    const updated = await populatePost(Post.findById(post._id));

    if (added && !post.author.equals(req.user._id)) {
      const notif = await Notification.create({
        recipient: post.author,
        actor: req.user._id,
        type: 'reaction',
        post: post._id,
        message: `${req.user.name} marked your ${post.category.toLowerCase()} as ${type}.`,
      });
      const populated = await notif.populate('actor', 'name username avatar headline');
      req.app.get('emitToUser')?.(post.author.toString(), 'notification:new', populated);
    }

    res.json({ post: updated });
  } catch (err) {
    res.status(500).json({ message: 'Reaction failed' });
  }
});

router.post('/:id/save', requireAuth, async (req, res) => {
  try {
    const me = await User.findById(req.user._id);
    const exists = me.savedPosts.some((id) => id.equals(req.params.id));
    if (exists) {
      me.savedPosts = me.savedPosts.filter((id) => !id.equals(req.params.id));
    } else {
      me.savedPosts.push(req.params.id);
    }
    await me.save();
    res.json({ saved: !exists, savedIds: me.savedPosts.map((id) => id.toString()) });
  } catch (err) {
    res.status(500).json({ message: 'Failed to bookmark post' });
  }
});

router.post('/:id/comments', requireAuth, async (req, res) => {
  try {
    const text = (req.body.text || '').trim();
    if (!text) return res.status(400).json({ message: 'Comment cannot be empty' });

    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    post.comments.push({ author: req.user._id, text });
    await post.save();

    const updated = await populatePost(Post.findById(post._id));

    if (!post.author.equals(req.user._id)) {
      const notif = await Notification.create({
        recipient: post.author,
        actor: req.user._id,
        type: 'comment',
        post: post._id,
        message: `${req.user.name} commented on your ${post.category.toLowerCase()}.`,
      });
      const populated = await notif.populate('actor', 'name username avatar headline');
      req.app.get('emitToUser')?.(post.author.toString(), 'notification:new', populated);
    }

    res.status(201).json({ post: updated });
  } catch (err) {
    res.status(500).json({ message: 'Failed to add comment' });
  }
});

router.delete('/:id/comments/:commentId', requireAuth, async (req, res) => {
  try {
    const post = await Post.findById(req.params.id);
    if (!post) return res.status(404).json({ message: 'Post not found' });

    const comment = post.comments.id(req.params.commentId);
    if (!comment) return res.status(404).json({ message: 'Comment not found' });

    if (!comment.author.equals(req.user._id) && !post.author.equals(req.user._id)) {
      return res.status(403).json({ message: 'Not authorized to remove comment' });
    }

    comment.deleteOne();
    await post.save();

    const updated = await populatePost(Post.findById(post._id));
    res.json({ post: updated });
  } catch (err) {
    res.status(500).json({ message: 'Failed to delete comment' });
  }
});

export default router;
