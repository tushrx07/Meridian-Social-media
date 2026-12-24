import { describe, it, expect } from 'vitest';
import request from 'supertest';
import { createApp } from '../app.js';
import { escapeRegex, sanitizeRequest } from '../middleware/security.js';

process.env.NODE_ENV = 'test';
const app = createApp();

describe('Phase 0 foundation', () => {
  it('GET /health returns ok status and security headers', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.service).toBe('meridian-api');
    expect(typeof res.body.uptime).toBe('number');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('GET /api/health returns ok status', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
  });

  it('returns consistent error envelope for unknown routes', async () => {
    const res = await request(app).get('/api/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.error).toEqual(
      expect.objectContaining({
        code: 'ROUTE_NOT_FOUND',
      })
    );
  });

  it('rejects unauthenticated requests to protected routes with 401 envelope', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('validates login payload with Zod before hitting DB', async () => {
    const res = await request(app).post('/api/auth/login').send({ identifier: '', password: '' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Array.isArray(res.body.error.details)).toBe(true);
  });

  it('validates register payload with Zod before hitting DB', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Test', username: 'ab', email: 'not-an-email', password: '123' });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.details.length).toBeGreaterThanOrEqual(3);
  });

  it('strips NoSQL injection keys from req.body and req.query', () => {
    const req = {
      body: { identifier: 'tushar', $where: '1==1', nested: { 'a.b': 1, $gt: '', ok: 'yes' } },
      query: { q: 'hello', $ne: 'x' },
      params: { id: '123' },
    };
    let called = false;
    sanitizeRequest(req, {}, () => {
      called = true;
    });
    expect(called).toBe(true);
    expect(req.body.$where).toBeUndefined();
    expect(req.body.nested.$gt).toBeUndefined();
    expect(req.body.nested['a.b']).toBeUndefined();
    expect(req.body.nested.ok).toBe('yes');
    expect(req.query.$ne).toBeUndefined();
    expect(req.query.q).toBe('hello');
  });

  it('escapes regex metacharacters safely', () => {
    expect(escapeRegex('a.*+?^${}()|[]\\b')).toBe('a\\.\\*\\+\\?\\^\\$\\{\\}\\(\\)\\|\\[\\]\\\\b');
  });
});
