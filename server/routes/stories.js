import express from 'express';
import Story from '../models/Story.js';
import { requireAuth, optionalAuth } from '../middleware/auth.js';
import { upload, verifyUploadedMedia, getUploadedUrl } from '../middleware/upload.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const router = express.Router();

function serializeStory(doc, userId) {
  const obj = doc.toObject ? doc.toObject() : doc;
  const uid = String(userId);
  const authorId = String(obj.author?._id || obj.author);
  const isOwner = authorId === uid;
  const rawViewers = obj.viewers || [];
  const rawLikes = obj.likes || [];

  return {
    _id: obj._id,
    author: obj.author,
    caption: obj.caption,
    image: obj.image,
    backdrop: obj.backdrop,
    closeFriendsOnly: Boolean(obj.closeFriendsOnly),
    createdAt: obj.createdAt,
    expiresAt: obj.expiresAt,
    viewersCount: rawViewers.length,
    seenByMe: rawViewers.some((v) => String(v?._id || v) === uid),
    likesCount: rawLikes.length,
    likedByMe: rawLikes.some((l) => String(l?._id || l) === uid),
    viewers: isOwner ? rawViewers : [],
  };
}

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = { expiresAt: { $gt: new Date() } };
    if (!req.user) {
      query.closeFriendsOnly = { $ne: true };
    }
    const stories = await Story.find(query)
      .sort({ createdAt: -1 })
      .populate('author', 'name username avatar headline verified')
      .populate('viewers', 'name username avatar verified');

    res.json({
      stories: stories.map((s) => serializeStory(s, req.user?._id || null)),
    });
  })
);

router.post(
  '/',
  requireAuth,
  upload.single('image'),
  verifyUploadedMedia(),
  asyncHandler(async (req, res) => {
    const caption = (req.body.caption || '').trim();
    const backdrop = req.body.backdrop || '#1A1A1A';
    const closeFriendsOnly =
      req.body.closeFriendsOnly === 'true' || req.body.closeFriendsOnly === true;
    const image = req.file ? getUploadedUrl(req.file) : '';

    if (!caption && !image) {
      throw new AppError(400, 'EMPTY_STORY', 'Add a note or a photo for your story.');
    }

    const created = await Story.create({
      author: req.user._id,
      caption,
      backdrop,
      image,
      closeFriendsOnly,
    });

    const story = await created.populate('author', 'name username avatar headline verified');
    res.status(201).json({ story: serializeStory(story, req.user._id) });
  })
);

router.post(
  '/:id/view',
  requireAuth,
  asyncHandler(async (req, res) => {
    const story = await Story.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { viewers: req.user._id } },
      { new: true }
    );
    if (!story) throw new AppError(404, 'NOT_FOUND', 'Story not found.');
    res.json({ viewersCount: story.viewers.length, seenByMe: true });
  })
);

router.post(
  '/:id/react',
  requireAuth,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);
    if (!story) throw new AppError(404, 'NOT_FOUND', 'Story not found.');

    const uid = req.user._id;
    const alreadyLiked = story.likes.some((id) => id.equals(uid));
    if (alreadyLiked) {
      story.likes = story.likes.filter((id) => !id.equals(uid));
    } else {
      story.likes.push(uid);
    }
    await story.save();

    res.json({ likesCount: story.likes.length, likedByMe: !alreadyLiked });
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const story = await Story.findById(req.params.id);
    if (!story) throw new AppError(404, 'NOT_FOUND', 'Story not found.');
    if (!story.author.equals(req.user._id)) {
      throw new AppError(403, 'FORBIDDEN', 'You can only delete your own story.');
    }
    await story.deleteOne();
    res.json({ deleted: true, id: req.params.id });
  })
);

export default router;
