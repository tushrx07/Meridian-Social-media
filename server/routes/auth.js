import crypto from 'crypto';
import express from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { requireAuth, setAuthCookie, signToken, getCookieOptions } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/AppError.js';
import { sendPasswordResetEmail } from '../utils/mailer.js';

const router = express.Router();

const registerSchema = {
  body: z.object({
    name: z.string().trim().min(1, 'Name is required').max(80),
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters')
      .max(30, 'Username must be at most 30 characters')
      .regex(/^[a-zA-Z0-9_.-]+$/, 'Username may only contain letters, numbers, dots, underscores, and hyphens'),
    email: z.string().trim().email('Enter a valid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
    headline: z.string().trim().max(120).optional(),
    organization: z.string().trim().max(100).optional(),
    location: z.string().trim().max(80).optional(),
  }),
};

const loginSchema = {
  body: z.object({
    identifier: z.string().trim().min(1, 'Email or username is required'),
    password: z.string().min(1, 'Password is required'),
  }),
};

const forgotPasswordSchema = {
  body: z.object({
    email: z.string().trim().email('Enter a valid email address'),
  }),
};

const resetPasswordSchema = {
  body: z.object({
    token: z.string().trim().min(10, 'Reset token is required'),
    password: z.string().min(6, 'Password must be at least 6 characters').max(128),
  }),
};

router.post(
  '/register',
  authLimiter,
  validate(registerSchema),
  asyncHandler(async (req, res) => {
    const { name, username, email, password, headline, organization, location } = req.body;

    const cleanUsername = username.toLowerCase();
    const cleanEmail = email.toLowerCase();

    const existing = await User.findOne({
      $or: [{ email: cleanEmail }, { username: cleanUsername }],
    });
    if (existing) {
      throw new AppError(
        409,
        existing.email === cleanEmail ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN',
        existing.email === cleanEmail
          ? 'Email is already registered'
          : 'Username is already taken'
      );
    }

    const user = await User.create({
      name,
      username: cleanUsername,
      email: cleanEmail,
      password,
      headline: headline || 'Member of Meridian',
      organization: organization || '',
      location: location || '',
    });

    const token = signToken(user._id);
    setAuthCookie(res, token);

    res.status(201).json({
      user: user.toSafeJSON(),
    });
  })
);

router.post(
  '/login',
  authLimiter,
  validate(loginSchema),
  asyncHandler(async (req, res) => {
    const { identifier, password } = req.body;
    const clean = identifier.toLowerCase();

    const user = await User.findOne({
      $or: [{ email: clean }, { username: clean }],
    }).select('+password');

    if (!user || !(await user.comparePassword(password))) {
      throw new AppError(401, 'INVALID_CREDENTIALS', 'Invalid credentials');
    }

    const token = signToken(user._id);
    setAuthCookie(res, token);

    res.json({
      user: user.toSafeJSON(),
    });
  })
);

router.post('/logout', (_req, res) => {
  const { maxAge: _ignored, ...clearOpts } = getCookieOptions();
  res.clearCookie('meridian_token', clearOpts);
  res.json({ ok: true });
});

router.post(
  '/forgot-password',
  authLimiter,
  validate(forgotPasswordSchema),
  asyncHandler(async (req, res) => {
    const cleanEmail = req.body.email.toLowerCase();
    const user = await User.findOne({ email: cleanEmail });

    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');

      user.resetPasswordTokenHash = tokenHash;
      user.resetPasswordExpiresAt = new Date(Date.now() + 15 * 60 * 1000);
      await user.save({ validateBeforeSave: false });

      const clientOrigin = (process.env.CLIENT_URL || 'http://localhost:5173')
        .split(',')[0]
        .trim()
        .replace(/\/+$/, '');
      const resetUrl = `${clientOrigin}/reset-password?token=${rawToken}`;

      await sendPasswordResetEmail({
        to: user.email,
        name: user.name,
        resetUrl,
      }).catch(() => {});
    }

    res.json({
      ok: true,
      message: 'If an account exists for that email, a password reset link has been sent.',
    });
  })
);

router.post(
  '/reset-password',
  authLimiter,
  validate(resetPasswordSchema),
  asyncHandler(async (req, res) => {
    const tokenHash = crypto.createHash('sha256').update(req.body.token).digest('hex');
    const user = await User.findOne({
      resetPasswordTokenHash: tokenHash,
      resetPasswordExpiresAt: { $gt: new Date() },
    }).select('+password +resetPasswordTokenHash +resetPasswordExpiresAt');

    if (!user) {
      throw new AppError(400, 'INVALID_RESET_TOKEN', 'Reset link is invalid or has expired');
    }

    user.password = req.body.password;
    user.resetPasswordTokenHash = undefined;
    user.resetPasswordExpiresAt = undefined;
    await user.save();

    res.json({
      ok: true,
      message: 'Password updated successfully. You can now sign in.',
    });
  })
);

router.get(
  '/me',
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await User.findById(req.user._id)
      .select('-password')
      .populate('connections', 'name username avatar headline isOnline lastSeen verified')
      .populate('incomingRequests', 'name username avatar headline organization verified')
      .populate('outgoingRequests', 'name username avatar headline organization verified');

    res.json({ user });
  })
);

export default router;
