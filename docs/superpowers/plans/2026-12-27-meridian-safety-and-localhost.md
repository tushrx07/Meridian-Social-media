# Meridian Social Safety & Localhost Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Harden Meridian Social's API and data safety (cookie-only auth, magic-byte upload validation, route validation/privacy checks), add a zero-setup local MongoDB fallback, verify with tests/lint/build, and run it on `localhost:5173` in the browser.

**Architecture:** Express 4 + Mongoose 8 + Socket.IO 4 backend (`server/`) with `mongodb-memory-server` fallback when no external MongoDB is configured, paired with a React 18 + Vite 6 frontend (`client/`) authenticating solely via `httpOnly` cookies.

**Tech Stack:** Node.js ESM, Express, Mongoose, Socket.IO, Zod, Multer, Vitest, Supertest, React 18, Vite 6, Tailwind CSS 3.

**Spec:** `docs/superpowers/specs/2026-12-27-meridian-safety-and-localhost-design.md`

## Global Constraints
- Never commit `server/.env` or secrets.
- Preserve existing API response shapes where frontend callers depend on them while removing raw `token` from auth JSON responses.
- All tests (`npm test`), linter (`npm run lint`), and production build (`npm run build`) must pass after final edits.

## Review Focus
- Spoofed file upload (e.g., `.png` filename with `image/png` MIME header containing `<html>` or `<script>`): must be rejected with `400` and deleted from `server/uploads/`.
- Unauthenticated or cross-user Socket.IO / message reaction / private post access: must return `401`/`403` and never leak private data.
- Missing `MONGODB_URI` on a machine without `mongod`: `connectDB()` must seamlessly start `mongodb-memory-server` and `server.js` must auto-seed demo users.
- Client auth after removing `localStorage`: login, page reload (`/auth/me`), Socket.IO connection, and logout must all work via `httpOnly` cookie alone.
- Invalid ObjectId in route params (`/api/posts/:id`, `/api/users/:id`): must return `400`/`404` `AppError`, never an unhandled `500` CastError.

---

### Task 1: Dependencies, `.env`, and Zero-Setup Local MongoDB Fallback
**Files:**
- Create: `server/.env` (gitignored)
- Modify: `server/package.json`, `server/config/db.js`, `server/seed.js`, `server/server.js`
- Test: `server/tests/foundation.test.js`

- [ ] **Step 1:** Install root, server, and client dependencies, plus `mongodb-memory-server` in `server/` (`devDependencies` or `dependencies` for local dev).
- [ ] **Step 2:** Create `server/.env` from `server/.env.example` with a generated 64-char hex `JWT_SECRET` and `MONGODB_URI=` unset (or commented) so local dev uses the in-memory fallback unless configured.
- [ ] **Step 3:** Update `server/config/db.js` to fall back to `mongodb-memory-server` when `MONGODB_URI` is not set (in non-production), and close it cleanly on shutdown.
- [ ] **Step 4:** Export `seedDatabase()` from `server/seed.js` (running `process.exit` only when executed directly as CLI) and call `seedDatabase()` in `server/server.js` when `User.countDocuments() === 0` on an in-memory DB.

### Task 2: Cookie-Only Authentication (Server + Client + Socket.IO)
**Files:**
- Modify: `server/routes/auth.js`, `server/middleware/auth.js`, `server/socket/index.js`, `client/src/api/client.js`, `client/src/context/AuthContext.jsx`, `client/src/context/SocketContext.jsx`
- Test: `server/tests/security.test.js`

- [ ] **Step 1:** Write failing test verifying `/api/auth/register` and `/api/auth/login` set `httpOnly` `meridian_token` cookie and do NOT expose `token` in JSON body.
- [ ] **Step 2:** Update `server/routes/auth.js` to omit `token` from JSON responses, and update `client/src/api/client.js`, `client/src/context/AuthContext.jsx`, and `client/src/context/SocketContext.jsx` to remove all `localStorage` token reads/writes and rely on `withCredentials: true`.
- [ ] **Step 3:** Update `server/middleware/auth.js` and `server/socket/index.js` to enforce `JWT_SECRET` safely and parse cookies cleanly.

### Task 3: Magic-Byte Upload Verification & Route Input Safety
**Files:**
- Modify: `server/middleware/upload.js`, `server/middleware/errorHandler.js`
- Test: `server/tests/security.test.js`

- [ ] **Step 1:** Write failing test verifying a spoofed upload (`.png` with `<html>` bytes) is rejected with `400` and removed from disk, while a valid PNG header is accepted.
- [ ] **Step 2:** Add `verifyUploadedMedia` middleware in `server/middleware/upload.js` that reads magic bytes of uploaded files (JPEG, PNG, WebP, GIF, AVIF, MP4/MOV/WebM) and unlinks + throws `AppError(400, 'INVALID_FILE_TYPE', ...)` on mismatch.
- [ ] **Step 3:** Wire `verifyUploadedMedia` on upload routes in `server/routes/posts.js`, `server/routes/users.js`, `server/routes/stories.js`, and `server/routes/messages.js`.
- [ ] **Step 4:** Audit route params/queries across `server/routes/*.js` for `CastError` / `ObjectId` validation and ensure `errorHandler.js` maps `CastError` cleanly to `400 INVALID_ID`.

### Task 4: Verification & Live Browser Launch
- [ ] **Step 1:** Run `npm test`, `npm run lint`, and `npm run build` — verify all pass.
- [ ] **Step 2:** Start `npm run dev` (API `:5050` + Web `:5173`), wait for healthy startup, and launch the browser subagent to open `http://localhost:5173`, sign in with `tushar@meridian.org` / `password123`, and verify the live app renders and works cleanly.
