import 'dotenv/config';
import http from 'http';
import express from 'express';
import cors from 'cors';
import { WebSocketServer } from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { runMigrations, getOrCreateRoom } from './db';
import { handleConnection } from './handlers';

const app = express();
const PORT = parseInt(process.env['PORT'] ?? '3001', 10);
const CORS_ORIGIN = process.env['CORS_ORIGIN'] ?? 'http://localhost:3000';

// ─── Middleware ───────────────────────────────────────────────────────────────

app.use(cors({ origin: CORS_ORIGIN, credentials: true }));
app.use(express.json());

// ─── REST Routes ──────────────────────────────────────────────────────────────

app.get('/', (_req, res) => {
  res.json({
    name: 'Excelidraw API',
    status: 'running',
    health: '/health',
    websocket: '/ws',
  });
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', ts: new Date().toISOString() });
});

app.post('/api/rooms', async (req, res) => {
  try {
    const { name } = req.body as { name?: string };
    if (!name || name.trim().length === 0) {
      res.status(400).json({ error: 'Room name is required' });
      return;
    }
    const id = uuidv4();
    const room = await getOrCreateRoom(id, name.trim());
    res.status(201).json({ room: { id: room.id, name: room.name } });
  } catch (err) {
    console.error('[api] POST /api/rooms', err);
    res.status(500).json({ error: 'Failed to create room' });
  }
});

app.get('/api/rooms/:roomId', async (req, res) => {
  try {
    const { roomId } = req.params as { roomId: string };
    const room = await getOrCreateRoom(roomId, `Room ${roomId.slice(0, 8)}`);
    res.json({ room: { id: room.id, name: room.name } });
  } catch (err) {
    console.error('[api] GET /api/rooms/:roomId', err);
    res.status(500).json({ error: 'Failed to get room' });
  }
});

// ─── HTTP + WebSocket Server ──────────────────────────────────────────────────

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

wss.on('connection', (ws, req) => {
  console.info(`[ws] New connection from ${req.socket.remoteAddress}`);
  handleConnection(ws);
});

wss.on('error', (err) => {
  console.error('[wss] Server error', err);
});

// ─── Startup ──────────────────────────────────────────────────────────────────

async function start(): Promise<void> {
  try {
    await runMigrations();
    server.listen(PORT, () => {
      console.info(`[server] Listening on http://localhost:${PORT}`);
      console.info(`[server] WebSocket on  ws://localhost:${PORT}/ws`);
    });
  } catch (err) {
    console.error('[server] Failed to start', err);
    process.exit(1);
  }
}

start();
