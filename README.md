# Meridian — Full-Stack Social Media & Live Messaging Platform

Built with **MongoDB Atlas + Mongoose**, **Express**, **Socket.IO**, **React 18 + Vite**, **Tailwind CSS**, **GSAP**, **Framer Motion**, and **Lenis**.

## Official Visual Direction
- **Palette**: Oxford Navy (`#10233E`), Archival Ivory (`#F6F4EE`), Rag Paper White (`#FFFFFF`), Heritage Brass (`#B5893D`), Slate Teal (`#1D4B4F`).
- **Typography**: Playfair Display (editorial serif), Plus Jakarta Sans (UI sans), JetBrains Mono (timestamps & status).
- **Live Messaging**: Floating Messenger Dock (simultaneous mini chat windows while browsing) + full-screen `/messages` hub with live typing indicators, online presence, read receipts, image attachments, and message reactions.

## Quick Start (Localhost)

```bash
npm run install:all
npm run seed
npm run dev
```

Open **http://localhost:5173** and sign in with:
- `tushar@meridian.org` / `password123`
- `aarav@meridian.org` / `password123` (open in a second/incognito window to test live Socket.IO chat!)
