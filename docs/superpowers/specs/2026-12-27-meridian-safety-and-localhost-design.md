# Meridian Social — API Safety, Data Safety & Localhost Setup Design

## Intent & Goal
Harden Meridian Social's API and data handling for safe operation and run it live on `localhost` (`http://localhost:5173` web, `http://localhost:5050` API) in the browser without requiring a separate MongoDB system installation.

## Approaches Considered
1. **Zero-setup `mongodb-memory-server` dev fallback + security hardening (Selected):** Add `mongodb-memory-server` as a dev dependency in `server/` so when `MONGODB_URI` is unset (or unreachable in local dev), `connectDB()` spins up an embedded MongoDB instance and auto-seeds demo data on startup. Pair this with cookie-only auth, magic-byte upload verification, Zod validation across routes, and integration tests.
2. **Require external MongoDB / Atlas:** Fails out of the box on machines without `mongod`/`docker` and blocks immediate localhost verification.

## Key Design Decisions
- **Cookie-only session auth:** Remove `localStorage` token storage and Bearer token injection in `client/src/api/client.js`, `client/src/context/AuthContext.jsx`, and `client/src/context/SocketContext.jsx`. Rely on `httpOnly`, `SameSite=Lax` cookies (`meridian_token`) for both REST and Socket.IO (`withCredentials: true`). Stop returning raw `token` in `/api/auth/login` and `/api/auth/register` responses.
- **Magic-byte upload validation:** Inspect uploaded file headers in `server/middleware/upload.js` after Multer saves (or via buffer/file-descriptor read) to verify JPEG, PNG, WebP, GIF, AVIF, MP4, WebM, and MOV signatures, deleting rejected files immediately and returning a `400 INVALID_FILE_TYPE` `AppError`.
- **Safe routes & error handling:** Ensure `server/routes/posts.js`, `server/routes/users.js`, `server/routes/messages.js`, `server/routes/stories.js`, `server/routes/notifications.js`, and `server/routes/settings.js` validate inputs/IDs cleanly and use `AppError`/`asyncHandler` consistently.
- **Local environment & zero-config DB:** Generate `server/.env` with a cryptographically random `JWT_SECRET` (gitignored), add `mongodb-memory-server` fallback in `server/config/db.js`, export `seedDatabase()` from `server/seed.js`, and auto-seed empty in-memory databases in `server/server.js`.
- **Verification:** Expand `server/tests/` with Vitest + Supertest tests covering cookie-only auth, magic-byte upload rejection, and core API safety, run `npm test`, `npm run lint`, `npm run build`, start the servers, and open `http://localhost:5173` in the browser.
