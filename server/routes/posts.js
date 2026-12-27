import express from 'express';
import mongoose from 'mongoose';
import Post from '../models/Post.js';
import User from '../models/User.js';
import Notification from '../models/Notification.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { escapeRegex } from '../middleware/security.js';
import { uploadMedia, verifyUploadedMedia, getUploadedUrl } from '../middleware/upload.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const router = express.Router();

const AUTHOR_FIELDS = 'name username avatar headline organization verified isOnline';

async function populatePost(query) {
  return query
    .populate('author', AUTHOR_FIELDS)
    .populate('comments.author', 'name username avatar headline verified');
}

function extractTagsAndMentions(content = '') {
  const tags = Array.from(
    new Set((content.match(/#[a-zA-Z0-9_]+/g) || []).map((t) => t.slice(1).toLowerCase()))
  );
  const mentions = Array.from(
    new Set((content.match(/@[a-zA-Z0-9_.-]+/g) || []).map((m) => m.slice(1).toLowerCase()))
  );
  return { tags, mentions };
}

function isValidObjectId(id) {
  return mongoose.Types.ObjectId.isValid(id);
}

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const { filter = 'all', limit = '15', cursor = '', q = '', tag = '' } = req.query;
    const pageSize = Math.min(Math.max(parseInt(limit, 10) || 15, 1), 40);
    const me = req.user ? await User.findById(req.user._id) : null;

    const criteria = { archivedAt: null };
    if (!me) {
      const privateUsers = await User.find({ isPrivate: true }).distinct('_id');
      if (privateUsers.length > 0) {
        criteria.author = { $nin: privateUsers };
      }
      if (filter === 'media') {
        criteria.$or = [{ image: { $ne: '' } }, { 'media.0': { $exists: true } }];
      }
    } else if (filter === 'following') {
      criteria.author = { $in: [req.user._id, ...(me.connections || [])] };
    } else if (filter === 'saved') {
      criteria._id = { $in: me.savedPosts || [] };
    } else if (filter === 'media') {
      criteria.$or = [{ image: { $ne: '' } }, { 'media.0': { $exists: true } }];
    } else if (filter === 'archived') {
      criteria.author = req.user._id;
      criteria.archivedAt = { $ne: null };
    }

    if (tag.trim()) {
      criteria.tags = tag.trim().toLowerCase().replace(/^#/, '');
    }

    if (q.trim()) {
      const safeQ = escapeRegex(q.trim());
      criteria.$or = [
        { content: { $regex: safeQ, $options: 'i' } },
        { tags: { $regex: safeQ, $options: 'i' } },
        { location: { $regex: safeQ, $options: 'i' } },
      ];
    }

    if (cursor && typeof cursor === 'string') {
      const [createdAtStr, idStr] = cursor.split('_');
      const cursorDate = new Date(createdAtStr);
      if (!Number.isNaN(cursorDate.getTime()) && isValidObjectId(idStr)) {
        const cursorCond = {
          $or: [
            { createdAt: { $lt: cursorDate } },
            { createdAt: cursorDate, _id: { $lt: new mongoose.Types.ObjectId(idStr) } },
          ],
        };
        criteria.$and = [...(criteria.$and || []), cursorCond];
      }
    }

    const docs = await populatePost(
      Post.find(criteria)
        .sort({ createdAt: -1, _id: -1 })
        .limit(pageSize + 1)
    );

    const hasMore = docs.length > pageSize;
    const posts = hasMore ? docs.slice(0, pageSize) : docs;
    const last = posts[posts.length - 1];
    const nextCursor = hasMore && last ? `${last.createdAt.toISOString()}_${last._id}` : null;

    res.json({
      posts,
      nextCursor,
      hasMore,
      savedIds: me ? (me.savedPosts || []).map((id) => id.toString()) : [],
    });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const post = await populatePost(Post.findById(req.params.id));
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    const isOwner = req.user && post.author._id.equals(req.user._id);
    if (post.archivedAt && !isOwner) {
      throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    }
    if (!req.user) {
      const authorDoc = await User.findById(post.author._id).select('isPrivate');
      if (authorDoc?.isPrivate) {
        throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
      }
    }

    const me = req.user ? await User.findById(req.user._id).select('savedPosts') : null;
    res.json({
      post,
      isSaved: me ? (me.savedPosts || []).some((id) => id.equals(post._id)) : false,
    });
  })
);

router.post(
  '/',
  requireAuth,
  uploadMedia.fields([
    { name: 'image', maxCount: 1 },
    { name: 'media', maxCount: 10 },
  ]),
  verifyUploadedMedia({ allowVideo: true }),
  asyncHandler(async (req, res) => {
    const content = (req.body.content || '').trim();
    const category = req.body.category || 'Dispatch';
    const location = (req.body.location || '').trim().slice(0, 80);
    const commentsDisabled = req.body.commentsDisabled === 'true';
    const hideLikes = req.body.hideLikes === 'true';

    let altTexts = [];
    if (req.body.altTexts) {
      try {
        const parsed = JSON.parse(req.body.altTexts);
        if (Array.isArray(parsed)) altTexts = parsed.map((a) => String(a || '').slice(0, 300));
      } catch {
        altTexts = [];
      }
    }

    const uploadedFiles = [
      ...(req.files?.media || []),
      ...(req.files?.image || []),
    ].slice(0, 10);

    const media = uploadedFiles.map((file, idx) => ({
      url: getUploadedUrl(file),
      type: file.mimetype.startsWith('video/') ? 'video' : 'image',
      alt: altTexts[idx] || '',
    }));

    const firstImage = media.find((m) => m.type === 'image')?.url || '';

    if (!content && media.length === 0) {
      throw new AppError(400, 'EMPTY_POST', 'Add a caption or media before sharing.');
    }

    const { tags, mentions } = extractTagsAndMentions(content);

    const created = await Post.create({
      author: req.user._id,
      content: content.slice(0, 2200),
      category,
      image: firstImage,
      media,
      tags,
      mentions,
      location,
      commentsDisabled,
      hideLikes,
    });

    const post = await populatePost(Post.findById(created._id));

    // Emit only to author and their connected followers (avoid global broadcast)
    const emitToUser = req.app.get('emitToUser');
    if (emitToUser) {
      const me = await User.findById(req.user._id).select('connections');
      emitToUser(req.user._id.toString(), 'post:created', post);
      for (const peerId of me?.connections || []) {
        emitToUser(peerId.toString(), 'post:created', post);
      }
    }

    res.status(201).json({ post });
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    if (!post.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to edit this post');
    }

    if (typeof req.body.content === 'string') {
      const nextContent = req.body.content.trim().slice(0, 2200);
      if (!nextContent && !post.image && (!post.media || post.media.length === 0)) {
        throw new AppError(400, 'EMPTY_POST', 'Caption cannot be empty for a text post.');
      }
      if (nextContent !== post.content) {
        post.content = nextContent;
        const { tags, mentions } = extractTagsAndMentions(nextContent);
        post.tags = tags;
        post.mentions = mentions;
        post.editedAt = new Date();
      }
    }
    if (typeof req.body.location === 'string') {
      post.location = req.body.location.trim().slice(0, 80);
    }
    if (typeof req.body.commentsDisabled === 'boolean') {
      post.commentsDisabled = req.body.commentsDisabled;
    }
    if (typeof req.body.hideLikes === 'boolean') {
      post.hideLikes = req.body.hideLikes;
    }
    if (typeof req.body.pinned === 'boolean') {
      post.pinned = req.body.pinned;
    }

    await post.save();
    const updated = await populatePost(Post.findById(post._id));
    res.json({ post: updated });
  })
);

router.post(
  '/:id/archive',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    if (!post.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to archive this post');
    }

    post.archivedAt = post.archivedAt ? null : new Date();
    await post.save();
    res.json({ archived: Boolean(post.archivedAt), id: post._id.toString() });
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    if (!post.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to delete this post');
    }

    await post.deleteOne();
    res.json({ ok: true, id: req.params.id });
  })
);

router.post(
  '/:id/react',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const { type = 'like' } = req.body;
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');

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
        message: `${req.user.username} liked your post.`,
      });
      const populated = await notif.populate('actor', 'name username avatar headline');
      req.app.get('emitToUser')?.(post.author.toString(), 'notification:new', populated);
    }

    res.json({ post: updated });
  })
);

router.post(
  '/:id/save',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const me = await User.findById(req.user._id);
    const exists = me.savedPosts.some((id) => id.equals(req.params.id));
    if (exists) {
      me.savedPosts = me.savedPosts.filter((id) => !id.equals(req.params.id));
    } else {
      me.savedPosts.push(req.params.id);
    }
    await me.save();
    res.json({ saved: !exists, savedIds: me.savedPosts.map((id) => id.toString()) });
  })
);

router.post(
  '/:id/comments',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid post ID');
    }
    const text = (req.body.text || '').trim();
    const parentId = req.body.parentId || null;
    if (!text) throw new AppError(400, 'EMPTY_COMMENT', 'Comment cannot be empty');

    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');
    if (post.commentsDisabled) {
      throw new AppError(403, 'COMMENTS_DISABLED', 'Comments are turned off for this post.');
    }

    let resolvedParent = null;
    if (parentId && isValidObjectId(parentId)) {
      const parentComment = post.comments.id(parentId);
      if (parentComment) {
        // One level of replies only
        resolvedParent = parentComment.parent || parentComment._id;
      }
    }

    post.comments.push({
      author: req.user._id,
      parent: resolvedParent,
      text: text.slice(0, 1000),
    });
    await post.save();

    const updated = await populatePost(Post.findById(post._id));

    if (!post.author.equals(req.user._id)) {
      const notif = await Notification.create({
        recipient: post.author,
        actor: req.user._id,
        type: 'comment',
        post: post._id,
        message: `${req.user.username} commented on your post.`,
      });
      const populated = await notif.populate('actor', 'name username avatar headline');
      req.app.get('emitToUser')?.(post.author.toString(), 'notification:new', populated);
    }

    res.status(201).json({ post: updated });
  })
);

router.post(
  '/:id/comments/:commentId/like',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.commentId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid identifier');
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');

    const comment = post.comments.id(req.params.commentId);
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');

    if (!Array.isArray(comment.likes)) comment.likes = [];
    const idx = comment.likes.findIndex((id) => id.equals(req.user._id));
    if (idx >= 0) {
      comment.likes.splice(idx, 1);
    } else {
      comment.likes.push(req.user._id);
    }

    await post.save();
    const updated = await populatePost(Post.findById(post._id));
    res.json({ post: updated });
  })
);

router.patch(
  '/:id/comments/:commentId',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.commentId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid identifier');
    }
    const text = (req.body.text || '').trim();
    if (!text) throw new AppError(400, 'EMPTY_COMMENT', 'Comment cannot be empty');

    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');

    const comment = post.comments.id(req.params.commentId);
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');
    if (!comment.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to edit this comment');
    }

    comment.text = text.slice(0, 1000);
    comment.editedAt = new Date();
    await post.save();

    const updated = await populatePost(Post.findById(post._id));
    res.json({ post: updated });
  })
);

router.delete(
  '/:id/comments/:commentId',
  requireAuth,
  asyncHandler(async (req, res) => {
    if (!isValidObjectId(req.params.id) || !isValidObjectId(req.params.commentId)) {
      throw new AppError(400, 'INVALID_ID', 'Invalid identifier');
    }
    const post = await Post.findById(req.params.id);
    if (!post) throw new AppError(404, 'POST_NOT_FOUND', 'Post not found');

    const comment = post.comments.id(req.params.commentId);
    if (!comment) throw new AppError(404, 'COMMENT_NOT_FOUND', 'Comment not found');

    if (!comment.author.equals(req.user._id) && !post.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'Not authorized to remove comment');
    }

    // Also remove child replies when deleting a top-level comment
    const targetId = comment._id;
    post.comments = post.comments.filter(
      (c) => !c._id.equals(targetId) && (!c.parent || !c.parent.equals(targetId))
    );
    await post.save();

    const updated = await populatePost(Post.findById(post._id));
    res.json({ post: updated });
  })
);

export default router;
