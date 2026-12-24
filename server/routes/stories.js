import express from 'express';
import Story from '../models/Story.js';
import { requireAuth } from '../middleware/auth.js';
import { upload } from '../middleware/upload.js';

const router = express.Router();

router.get('/', requireAuth, async (_req, res) => {
  try {
    const stories = await Story.find({ expiresAt: { $gt: new Date() } })
      .sort({ createdAt: -1 })
      .populate('author', 'name username avatar headline verified');

    res.json({ stories });
  } catch (err) {
    res.status(500).json({ message: 'Failed to load briefings' });
  }
});

router.post('/', requireAuth, upload.single('image'), async (req, res) => {
  try {
    const caption = (req.body.caption || '').trim();
    const backdrop = req.body.backdrop || '#10233E';
    const image = req.file ? `/uploads/${req.file.filename}` : '';

    if (!caption && !image) {
      return res.status(400).json({ message: 'Add a briefing note or an image' });
    }

    const created = await Story.create({
      author: req.user._id,
      caption,
      backdrop,
      image,
    });

    const story = await created.populate('author', 'name username avatar headline verified');
    res.status(201).json({ story });
  } catch (err) {
    res.status(500).json({ message: 'Failed to publish briefing' });
  }
});

router.post('/:id/view', requireAuth, async (req, res) => {
  try {
    const story = await Story.findByIdAndUpdate(
      req.params.id,
      { $addToSet: { viewers: req.user._id } },
      { new: true }
    );
    if (!story) return res.status(404).json({ message: 'Briefing not found' });
    res.json({ viewersCount: story.viewers.length });
  } catch (err) {
    res.status(500).json({ message: 'Failed to record view' });
  }
});

export default router;
