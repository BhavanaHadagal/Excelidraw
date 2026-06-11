# Excelidraw Clone

A production-ready **real-time collaborative whiteboard** built with a Turborepo monorepo, Next.js, WebSockets, and PostgreSQL — inspired by Excalidraw.

---

## Tech Stack

| Layer | Technology |
|---|---|
| Monorepo | Turborepo + pnpm workspaces |
| Frontend | Next.js 14, React 18, TypeScript, Tailwind CSS |
| Realtime | WebSocket (`ws` library) |
| Backend | Node.js, Express |
| Database | PostgreSQL (`pg`) |
| Package Manager | pnpm |

---

## Project Structure

```
excelidraw-clone/
├── apps/
│   ├── web/          # Next.js frontend (port 3000)
│   └── server/       # WebSocket + REST backend (port 3001)
├── packages/
│   ├── types/        # Shared TypeScript types (DrawingElement, WSMessage, etc.)
│   ├── ui/           # Shared React components (Button, Modal, Input)
│   └── config/       # Shared tsconfig and ESLint configs
├── turbo.json
├── pnpm-workspace.yaml
└── package.json
```

---

## Features

- **Drawing Tools**: Pencil (freehand), Rectangle, Circle/Ellipse, Line, Text, Eraser, Select & Move
- **Real-time Collaboration**: All users in the same room see each other's strokes instantly via WebSockets
- **Remote Cursors**: See where other users are drawing with labeled cursors
- **Undo / Redo**: Full undo/redo stack per session
- **Persistence**: Canvas data auto-saved to PostgreSQL (2s debounce)
- **Load on Join**: Existing canvas loaded from DB when a user joins a room
- **Export PNG**: One-click canvas export as PNG image
- **Clear Canvas**: Clears for all users simultaneously
- **Room Sharing**: Copy room ID to share with collaborators
- **Keyboard Shortcuts**: `V` select, `P` pencil, `R` rect, `C` circle, `L` line, `T` text, `E` eraser, `Ctrl+Z` undo, `Ctrl+Y` redo

---

## Prerequisites

- **Node.js** >= 18
- **pnpm** >= 8 (`npm install -g pnpm`)
- **PostgreSQL** running locally (or a remote DB)

---

## Setup

### 1. Clone and install dependencies

```bash
git clone <repo-url>
cd excelidraw-clone
pnpm install
```

### 2. Configure environment variables

**Backend (`apps/server`):**

```bash
cp apps/server/.env.example apps/server/.env
```

Edit `apps/server/.env`:
```env
PORT=3001
DATABASE_URL=postgresql://postgres:password@localhost:5432/excelidraw
CORS_ORIGIN=http://localhost:3000
```

**Frontend (`apps/web`):**

```bash
cp apps/web/.env.example apps/web/.env.local
```

Edit `apps/web/.env.local`:
```env
NEXT_PUBLIC_SERVER_URL=http://localhost:3001
NEXT_PUBLIC_WS_URL=ws://localhost:3001
```

### 3. Create the database

```sql
CREATE DATABASE excelidraw;
```

> The server will automatically run migrations on startup (creates the `rooms` table).

### 4. Build shared packages

```bash
pnpm run build --filter=@excelidraw/types
```

### 5. Start in development mode

```bash
pnpm dev
```

This starts both apps concurrently:
- **Web**: http://localhost:3000
- **Server**: http://localhost:3001

---

## Running Individually

```bash
# Frontend only
pnpm dev --filter=@excelidraw/web

# Backend only
pnpm dev --filter=@excelidraw/server
```

---

## Build for Production

```bash
pnpm build
```

Start production servers:

```bash
# Start backend
pnpm start --filter=@excelidraw/server

# Start frontend
pnpm start --filter=@excelidraw/web
```

---

## Deployment

This app has **two services** that must be deployed separately:

| Service | Host | Why |
|---|---|---|
| `apps/web` (Next.js) | **Vercel** | Optimized for Next.js static/SSR |
| `apps/server` (Express + WebSocket) | **Render** or **Railway** | Needs a long-running Node process with WebSocket support |
| Database | **Neon** (you already use this) | PostgreSQL in the cloud |

> Vercel alone cannot host the WebSocket server — it needs Render/Railway/Fly.io.

### Step 1 — Push code to GitHub

```bash
git init
git add .
git commit -m "Initial commit"
git branch -M main
git remote add origin https://github.com/YOUR_USERNAME/excelidraw-clone.git
git push -u origin main
```

### Step 2 — Deploy the backend (Render)

1. Go to [render.com](https://render.com) → **New** → **Web Service**
2. Connect your GitHub repo
3. If you created the service manually (not via Blueprint), set these in **Settings**:

| Setting | Value |
|---|---|
| **Build Command** | `pnpm install --frozen-lockfile --prod=false && pnpm run build:server` |
| **Start Command** | `node apps/server/dist/index.js` |

> `render.yaml` only applies when deploying via **Blueprint**. Manual services use the dashboard commands above.

4. Set these **environment variables**:

| Variable | Example |
|---|---|
| `DATABASE_URL` | Your Neon connection string (`postgresql://...@ep-xxx.neon.tech/neondb?sslmode=require`) |
| `CORS_ORIGIN` | `https://your-app.vercel.app` (set after Step 3) |
| `PORT` | `10000` (Render sets this automatically; keep default) |

5. Deploy and copy your server URL, e.g. `https://excelidraw-server.onrender.com`
6. Verify: open `https://excelidraw-server.onrender.com/health` — should return `{"status":"ok"}`

### Step 3 — Deploy the frontend (Vercel)

1. Go to [vercel.com](https://vercel.com) → **Add New Project** → import your repo
2. Set **Root Directory** to `apps/web`
3. Enable **"Include source files outside of the Root Directory"** (required for the monorepo)
4. Framework preset: **Next.js** (Vercel auto-detects; `vercel.json` sets install/build commands)
5. Add **environment variables**:

| Variable | Value |
|---|---|
| `NEXT_PUBLIC_SERVER_URL` | `https://excelidraw-server.onrender.com` |
| `NEXT_PUBLIC_WS_URL` | `wss://excelidraw-server.onrender.com` |

6. Deploy and copy your Vercel URL, e.g. `https://excelidraw-clone.vercel.app`

### Step 4 — Link frontend ↔ backend

Go back to **Render** → your server → **Environment** and update:

```
CORS_ORIGIN=https://excelidraw-clone.vercel.app
```

Redeploy the server (or it may auto-redeploy on env change).

### Step 5 — Test

1. Open your Vercel URL
2. Create a room
3. Open the same room URL in a second browser tab — drawings should sync in real time

### Alternative: Railway (both services)

You can deploy **both** apps on [Railway](https://railway.app):

- **Service 1 (server):** Root = repo root, build `pnpm build --filter=@excelidraw/server`, start `node apps/server/dist/index.js`
- **Service 2 (web):** Root = `apps/web`, build `cd ../.. && pnpm build --filter=@excelidraw/web`, start `pnpm start`

Set the same env vars on each service. Railway supports WebSockets on web services.

### Production env checklist

**Server (`apps/server`):**
```env
PORT=10000
DATABASE_URL=postgresql://user:pass@host/db?sslmode=require
CORS_ORIGIN=https://your-frontend.vercel.app
```

**Frontend (`apps/web`):**
```env
NEXT_PUBLIC_SERVER_URL=https://your-server.onrender.com
NEXT_PUBLIC_WS_URL=wss://your-server.onrender.com
```

> Use `wss://` (not `ws://`) in production. Use your Neon **pooled** connection string for `DATABASE_URL`.

### Free-tier notes

- **Render free** services spin down after ~15 min idle — first request may take 30–60s to wake up
- **Neon free** has connection limits — use the pooler endpoint (`-pooler` in the hostname)
- After deploying, do a hard refresh (`Ctrl+Shift+R`) if you see stale assets

---

## WebSocket Protocol

| Direction | Message Type | Description |
|---|---|---|
| Client → Server | `join_room` | Join a room with user info |
| Client → Server | `draw_start/update/end` | Drawing events |
| Client → Server | `erase_elements` | Remove elements by ID |
| Client → Server | `clear_canvas` | Clear all elements |
| Client → Server | `cursor_move` | Broadcast cursor position |
| Server → Client | `room_state` | Full state on join (elements + users) |
| Server → Client | `draw_start/update/end` | Broadcast drawing to room |
| Server → Client | `user_joined/left` | Room membership updates |
| Server → Client | `cursor_move` | Relay cursor positions |

---

## Database Schema

```sql
CREATE TABLE rooms (
  id          VARCHAR(36)  PRIMARY KEY,
  name        VARCHAR(255) NOT NULL,
  canvas_data JSONB        NOT NULL DEFAULT '[]',
  created_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW(),
  updated_at  TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);
```

---

## Architecture Notes

- **In-memory room state**: The server keeps active room data in a `Map<roomId, RoomState>` for fast reads/writes. Rooms are evicted from memory when the last user leaves.
- **Debounced persistence**: Canvas changes are written to PostgreSQL after a 2-second debounce to avoid thrashing the DB on every stroke.
- **Session identity**: User ID/name/color are stored in `sessionStorage` so they persist across page refreshes but not across tabs/devices.
- **Canvas rendering**: Uses the HTML5 Canvas 2D API with quadratic bezier curves for smooth pencil strokes. Full re-render on each state change.

---

## License

MIT
