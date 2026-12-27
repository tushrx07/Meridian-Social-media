import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { connectDB, disconnectDB } from '../config/db.js';
import { detectMediaSignature } from '../middleware/upload.js';
import User from '../models/User.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const uploadsDir = path.join(__dirname, '..', 'uploads');

process.env.NODE_ENV = 'test';
delete process.env.MONGODB_URI;

const app = createApp();

describe('Security & Data Safety', () => {
  beforeAll(async () => {
    await connectDB();
  }, 30000);

  afterAll(async () => {
    await disconnectDB();
  });

  it('detectMediaSignature accepts valid PNG/JPEG/GIF/WebP and rejects spoofed HTML', () => {
    const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const html = Buffer.from('<html><script>alert(1)</script></html>');
    const mp4 = Buffer.from([0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d]);

    expect(detectMediaSignature(png)).toBe(true);
    expect(detectMediaSignature(jpeg)).toBe(true);
    expect(detectMediaSignature(html)).toBe(false);
    expect(detectMediaSignature(mp4, { allowVideo: false })).toBe(false);
    expect(detectMediaSignature(mp4, { allowVideo: true })).toBe(true);
  });

  it('registers, logs in via httpOnly cookie only, and rejects invalid ObjectId cleanly', async () => {
    const agent = request.agent(app);

    const regRes = await agent.post('/api/auth/register').send({
      name: 'Security Tester',
      username: 'sec.tester',
      email: 'sec@meridian.org',
      password: 'password123',
    });

    expect(regRes.status).toBe(201);
    expect(regRes.body.token).toBeUndefined();
    expect(regRes.body.user.email).toBe('sec@meridian.org');
    expect(regRes.headers['set-cookie']?.some((c) => c.includes('meridian_token=') && c.includes('HttpOnly'))).toBe(true);

    const meRes = await agent.get('/api/auth/me');
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.username).toBe('sec.tester');

    const badIdRes = await agent.get('/api/posts/not-an-object-id');
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('INVALID_ID');

    const filesBefore = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0;
    const spoofRes = await agent
      .post('/api/posts')
      .field('content', 'Spoofed upload test')
      .attach('image', Buffer.from('<html><script>alert(1)</script></html>'), {
        filename: 'evil.png',
        contentType: 'image/png',
      });

    expect(spoofRes.status).toBe(400);
    expect(spoofRes.body.error.code).toBe('INVALID_FILE_TYPE');
    const filesAfter = fs.existsSync(uploadsDir) ? fs.readdirSync(uploadsDir).length : 0;
    expect(filesAfter).toBe(filesBefore);
  });

  it('allows safe guest read endpoints and supports forgot/reset password flow', async () => {
    const guestFeed = await request(app).get('/api/posts');
    expect(guestFeed.status).toBe(200);
    expect(Array.isArray(guestFeed.body.posts)).toBe(true);

    const guestStories = await request(app).get('/api/stories');
    expect(guestStories.status).toBe(200);
    expect(Array.isArray(guestStories.body.stories)).toBe(true);

    const health = await request(app).get('/health');
    expect(health.status).toBe(200);
    expect(health.body.database).toBe('connected');

    const forgotRes = await request(app)
      .post('/api/auth/forgot-password')
      .send({ email: 'sec@meridian.org' });
    expect(forgotRes.status).toBe(200);
    expect(forgotRes.body.ok).toBe(true);

    // Verify a valid reset token updates password and invalid token is rejected
    const userDoc = await User.findOne({ email: 'sec@meridian.org' });
    const rawToken = crypto.randomBytes(32).toString('hex');
    userDoc.resetPasswordTokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
    userDoc.resetPasswordExpiresAt = new Date(Date.now() + 10 * 60 * 1000);
    await userDoc.save({ validateBeforeSave: false });

    const badReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: 'invalid-token-value', password: 'newpassword123' });
    expect(badReset.status).toBe(400);

    const goodReset = await request(app)
      .post('/api/auth/reset-password')
      .send({ token: rawToken, password: 'newpassword123' });
    expect(goodReset.status).toBe(200);

    const loginNew = await request(app)
      .post('/api/auth/login')
      .send({ identifier: 'sec@meridian.org', password: 'newpassword123' });
    expect(loginNew.status).toBe(200);
  });
});
