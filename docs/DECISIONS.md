# Meridian Architectural & Dependency Decisions

## Stack & Hosting Defaults (Phase 0)

- **Frontend**: React 18 + Vite 6 + Tailwind CSS 3 (JavaScript ESM, matching existing repo). TypeScript migration can be adopted gradually later if needed.
- **Backend**: Node.js (ESM) + Express 4 + Mongoose 8 + Socket.IO 4.
- **Media storage**: Local disk (`server/uploads`) in development; signed Cloudinary/S3 adapter to be introduced in Phase 2 when multi-media and video pipeline is built.
- **Deployment target**: Static frontend on Vercel, API + Socket.IO on Render/Railway, MongoDB Atlas for database.
- **Error response envelope**: Standardized on `{ error: { code, message, details? }, message }` during the transition so new code reads `error.code`/`error.message` while existing frontend callers reading `data.message` keep working without regressions. Top-level `message` will be removed once all client callers share a single error parser in Phase 1/2.
- **Auth cookies**: Keep `httpOnly`, `SameSite=Lax`, `Secure` (in production) cookie as primary auth while retaining Bearer header compatibility in Phase 0 so existing sessions keep working; 15-minute access + rotating refresh token flow will be wired in Phase 3 (Accounts & Sessions).

## Dependencies Added (Exact Pinned Versions)

### Server (`server/package.json`)
- `helmet@9.0.0`: Standard HTTP security headers; considered writing custom header middleware.
- `express-rate-limit@8.7.6`: Per-IP rate limiting for auth and API routes; considered `rate-limiter-flexible` (heavier, Redis-oriented).
- `zod@4.6.7`: Request `body`/`query`/`params` validation; considered `joi`.
- `pino@10.4.0`: Low-overhead structured JSON logging; considered `winston`.
- `pino-http@11.0.0`: Express request logging with automatic request IDs; considered `morgan`.
- `vitest@5.1.2` (dev): Fast native ESM test runner; considered `jest` (requires extra ESM flags).
- `supertest@7.3.2` (dev): In-process HTTP assertions against Express `app`; considered raw `fetch`.

### Root (`package.json`)
- `eslint@9.39.5` & `@eslint/js@9.39.5` (dev): Flat-config linting compatible with `eslint-plugin-react`; pinned to v9 because `eslint-plugin-react@7.37.5` does not yet support ESLint 10.
- `globals@17.15.1` (dev): Node and browser global definitions for ESLint flat config.
- `eslint-plugin-react@7.37.5` & `eslint-plugin-react-hooks@7.1.1` (dev): React and Hooks lint rules.
- `prettier@3.10.3` (dev): Consistent formatting across `server/` and `client/`.
