# Meridian Repository Audit (Phase 0)

Audit completed before modifying code in Phase 0.

## 1. What Exists

### Repository layout
- **Root** (`package.json`): orchestrates `server/` and `client/` via `concurrently` (`npm run dev`, `npm run seed`, `npm run build`, `npm run install:all`). Not initialized as a Git repository; no `.gitignore`, linter, formatter, test suite, or CI workflow.
- **Backend** (`server/`, Node ESM, Express 4.21, Mongoose 8.9, Socket.IO 4.8, Multer 1.4):
  - Entry point: `server/server.js` (port `5050` default).
  - Database: `server/config/db.js` (MongoDB via `MONGODB_URI`, falls back to local `127.0.0.1:27017`).
  - Models: `User`, `Post`, `Story`, `Conversation`, `Message`, `Notification`.
  - Routes: `/api/auth`, `/api/users`, `/api/posts`, `/api/stories`, `/api/messages`, `/api/notifications`, `/api/health`.
  - Realtime: `server/socket/index.js` (JWT auth, online presence map, typing indicators, direct user emits).
  - Seed: `server/seed.js` (5 users, 4 posts, 3 stories, 2 conversations, 2 notifications).
- **Frontend** (`client/`, React 18, Vite 6, Tailwind CSS 3, React Router 6, Framer Motion 11, GSAP 3, Lenis 1, Lucide icons, Axios):
  - Pages: `AuthPage`, `FeedPage`, `NetworkPage`, `MessagesPage`, `ProfilePage`.
  - Components: `Layout`, `Avatar`, `StoriesBar`, `PostCard`, `PostLightbox`, `CreatePostModal`, `SmoothImage`, plus unused legacy files `MessengerDock` and `PostComposer`.
  - Contexts: `AuthContext`, `SocketContext`, `ToastContext`.

## 2. What Is Broken or Inconsistent

- **Port mismatch**: `server/.env.example` and `run-meridian.sh` reference port `5000`, while `server/server.js` and `client/vite.config.js` use `5050`.
- **Dead legacy components**: `client/src/components/MessengerDock.jsx` and `client/src/components/PostComposer.jsx` are not imported anywhere and reference undefined `fb-*` Tailwind classes from an earlier Facebook-style iteration.
- **Outdated documentation**: `README.md` still describes an earlier "Oxford Navy / Archival Ivory / Playfair Display" palette and floating messenger dock that were replaced by the current UI.
- **Hard-rule visual violations (to fix in Phase 1)**:
  - Rainbow gradient story rings (`.ig-ring`) and blue-to-violet DM gradient (`.ig-dm-sent`) in `client/src/index.css`.
  - Multi-colour gradient fallback avatars in `client/src/components/Avatar.jsx`.
  - Hard-coded hex colours scattered across components instead of CSS design tokens.
  - External Google Font (`Grand Hotel`) loaded from CDN instead of self-hosted wordmark/system stack.
  - Routine toast messages on everyday actions and emoji used inside `PostComposer.jsx`.
- **Inconsistent API error responses**: routes return `{ message }` with varying status codes and ad-hoc `try/catch` blocks; no error codes (`POST_NOT_FOUND`, etc.).

## 3. Security Problems

1. **IDOR in message reactions** (`server/routes/messages.js`): `POST /api/messages/messages/:messageId/react` does not verify that `req.user._id` is a participant (`sender` or `recipient`) of the message. Any authenticated user with a message ID can react to private messages.
2. **NoSQL injection risk**: request bodies and query parameters are passed to Mongoose without stripping `$`-prefixed or dotted keys.
3. **Regex DoS (ReDoS) risk**: `GET /api/users/search?q=` and `GET /api/posts?q=` pass raw user input directly into MongoDB `$regex` without escaping special regex metacharacters.
4. **Missing HTTP hardening**: no `helmet` headers, no rate limiting on `/api/auth/login`, `/api/auth/register`, or mutation endpoints.
5. **Weak password hashing cost**: `User.js` uses `bcrypt.genSalt(10)` instead of cost 12+.
6. **Hardcoded JWT secret fallback**: `middleware/auth.js` and `socket/index.js` silently fall back to `'meridian_dev_secret'` even if `NODE_ENV=production`.
7. **Token storage**: access token is stored in `localStorage` (`meridian_token`) in addition to an `httpOnly` cookie, increasing XSS blast radius (will migrate to cookie-only short-lived access + rotating refresh tokens in Phase 2/3).
8. **Upload validation**: `middleware/upload.js` only checks `file.mimetype` (client-supplied header) rather than inspecting magic bytes.

## 4. Performance Problems

- **N+1 query in conversations list**: `GET /api/messages/conversations` runs `Message.countDocuments` in a loop for every conversation instead of an aggregation or per-user unread counter.
- **Offset pagination**: `GET /api/posts` uses `skip` + `limit` instead of cursor pagination.
- **Missing database indexes**: `Post` lacks `{ author: 1, createdAt: -1 }` and `{ tags: 1, createdAt: -1 }`.
- **Global post broadcast**: `POST /api/posts` emits `post:created` to all connected sockets (`io.emit`) regardless of privacy or follow graph.
- **Client bundle size**: `vite build` produces a single 580 kB (187 kB gzip) JS chunk with no route-level code splitting; GSAP is bundled only for a small entrance animation on `AuthPage`.

## 5. Missing Foundations (Target for Phase 0 & Later Phases)

- **Phase 0**: `.gitignore`, `.env.example` alignment, ESLint + Prettier, `helmet`, rate limiting, NoSQL sanitization, Zod request validation, structured logging (`pino`) with request IDs, `/health` endpoint, graceful shutdown, centralized error handling, React `ErrorBoundary`, automated test suite (`vitest` + `supertest`), and GitHub Actions CI.
- **Later phases**: Design token system & `/styleguide` (Phase 1), multi-media posts/carousels/video/threaded comments/cursor pagination (Phase 2), full follow/privacy/block/mute/onboarding (Phase 3), full stories/highlights/archive (Phase 4), group DMs/voice notes/unsend/grouped notifications (Phase 5), Explore/Reels/reposts/For You ranking (Phase 6), settings/sessions/moderation/OG crawler tags (Phase 7), Lighthouse/a11y/PWA/deployment docs (Phase 8).

## 6. Technical Debt

- Route files (`server/routes/*.js`) mix HTTP parsing, validation, authorization, Mongoose queries, and Socket.IO emissions directly; no `controllers/` or `services/` layer yet.
- `server/server.js` tightly couples Express app setup with `connectDB()` and `server.listen()`, preventing clean in-process Supertest testing.
- `console.log` / `console.error` used directly instead of structured logging.
- Seed data has only 5 users and 4 posts, all referencing old editorial copy ("Oxford Navy and Archival Ivory").
