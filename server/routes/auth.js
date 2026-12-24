import express from 'express';
import { z } from 'zod';
import User from '../models/User.js';
import { requireAuth, setAuthCookie, signToken } from '../middleware/auth.js';
import { authLimiter } from '../middleware/security.js';
import { validate } from '../middleware/validate.js';
import { AppError, asyncHandler } from '../utils/AppError.js';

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
      token,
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
      token,
      user: user.toSafeJSON(),
    });
  })
);

router.post('/logout', (_req, res) => {
  res.clearCookie('meridian_token', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  res.json({ ok: true });
});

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
