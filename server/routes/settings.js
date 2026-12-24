import express from 'express';
import User from '../models/User.js';
import Report from '../models/Report.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

const router = express.Router();

router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const me = await User.findById(req.user._id)
      .select('isPrivate blockedUsers mutedUsers')
      .populate('blockedUsers', 'name username avatar verified')
      .populate('mutedUsers', 'name username avatar verified');

    res.json({
      isPrivate: Boolean(me?.isPrivate),
      blockedUsers: me?.blockedUsers || [],
      mutedUsers: me?.mutedUsers || [],
    });
  })
);

router.post(
  '/password',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { currentPassword, newPassword } = req.body || {};
    if (!currentPassword || !newPassword) {
      throw new AppError(400, 'MISSING_FIELDS', 'Enter both your current and new password.');
    }
    if (String(newPassword).length < 6) {
      throw new AppError(400, 'WEAK_PASSWORD', 'New password must be at least 6 characters.');
    }

    const me = await User.findById(req.user._id).select('+password');
    const valid = await me.comparePassword(String(currentPassword));
    if (!valid) {
      throw new AppError(401, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }

    me.password = String(newPassword);
    await me.save();
    res.json({ updated: true });
  })
);

router.post(
  '/block/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString()) {
      throw new AppError(400, 'INVALID_ACTION', 'You cannot block yourself.');
    }

    const me = await User.findById(req.user._id);
    const alreadyBlocked = (me.blockedUsers || []).some((id) => id.equals(targetId));
    if (alreadyBlocked) {
      me.blockedUsers = me.blockedUsers.filter((id) => !id.equals(targetId));
    } else {
      me.blockedUsers.push(targetId);
      me.connections = me.connections.filter((id) => !id.equals(targetId));
      me.incomingRequests = me.incomingRequests.filter((id) => !id.equals(targetId));
      me.outgoingRequests = me.outgoingRequests.filter((id) => !id.equals(targetId));
      await User.findByIdAndUpdate(targetId, {
        $pull: {
          connections: req.user._id,
          incomingRequests: req.user._id,
          outgoingRequests: req.user._id,
        },
      });
    }
    await me.save();
    res.json({ blocked: !alreadyBlocked, userId: targetId });
  })
);

router.post(
  '/mute/:userId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const targetId = req.params.userId;
    if (targetId === req.user._id.toString()) {
      throw new AppError(400, 'INVALID_ACTION', 'You cannot mute yourself.');
    }

    const me = await User.findById(req.user._id);
    const alreadyMuted = (me.mutedUsers || []).some((id) => id.equals(targetId));
    if (alreadyMuted) {
      me.mutedUsers = me.mutedUsers.filter((id) => !id.equals(targetId));
    } else {
      me.mutedUsers.push(targetId);
    }
    await me.save();
    res.json({ muted: !alreadyMuted, userId: targetId });
  })
);

router.post(
  '/reports',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { targetType, targetId, reason, details } = req.body || {};
    if (!targetType || !targetId) {
      throw new AppError(400, 'MISSING_FIELDS', 'targetType and targetId are required.');
    }
    const report = await Report.create({
      reporter: req.user._id,
      targetType,
      targetId,
      reason: reason || 'other',
      details: (details || '').trim(),
    });
    res.status(201).json({ reportId: report._id, status: report.status });
  })
);

export default router;
