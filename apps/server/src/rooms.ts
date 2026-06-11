import WebSocket from 'ws';
import { DrawingElement } from '@excelidraw/types';
import { saveCanvasData } from './db';

export type ConnectedClient = {
  connectionId: string;
  ws: WebSocket;
  userId: string;
  roomId: string;
};

type RoomState = {
  id: string;
  name: string;
  elements: DrawingElement[];
  clients: Map<string, ConnectedClient>;
  persistTimer: ReturnType<typeof setTimeout> | null;
};

const rooms = new Map<string, RoomState>();

// ─── Room Lifecycle ───────────────────────────────────────────────────────────

export function getOrCreateRoomState(
  roomId: string,
  roomName: string,
  initialElements: DrawingElement[],
): RoomState {
  const existing = rooms.get(roomId);
  if (existing) return existing;

  const state: RoomState = {
    id: roomId,
    name: roomName,
    elements: initialElements,
    clients: new Map(),
    persistTimer: null,
  };
  rooms.set(roomId, state);
  return state;
}

export function getRoomState(roomId: string): RoomState | undefined {
  return rooms.get(roomId);
}

// ─── Client Management ────────────────────────────────────────────────────────

export function addClientToRoom(
  roomId: string,
  userId: string,
  ws: WebSocket,
  connectionId: string,
): void {
  const room = rooms.get(roomId);
  if (!room) return;
  room.clients.set(connectionId, { connectionId, ws, userId, roomId });
}

export function removeClientFromRoom(
  roomId: string,
  connectionId: string,
): void {
  const room = rooms.get(roomId);
  if (!room) return;
  room.clients.delete(connectionId);
  // Keep room canvas in memory so reconnecting clients and late draw events still sync.
}

// ─── Element Mutations ────────────────────────────────────────────────────────

export function upsertElement(
  roomId: string,
  element: DrawingElement,
): void {
  const room = rooms.get(roomId);
  if (!room) return;
  const idx = room.elements.findIndex((e) => e.id === element.id);
  if (idx >= 0) {
    room.elements[idx] = element;
  } else {
    room.elements.push(element);
  }
  schedulePersist(room);
}

export function eraseElements(roomId: string, ids: string[]): void {
  const room = rooms.get(roomId);
  if (!room) return;
  const idSet = new Set(ids);
  room.elements = room.elements.filter((e) => !idSet.has(e.id));
  schedulePersist(room);
}

export function clearRoomCanvas(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  room.elements = [];
  schedulePersist(room);
}

export function getRoomElements(roomId: string): DrawingElement[] {
  return rooms.get(roomId)?.elements ?? [];
}

// ─── Broadcasting ─────────────────────────────────────────────────────────────

export function broadcastToRoom(
  roomId: string,
  message: object,
  excludeWs?: WebSocket,
): void {
  const room = rooms.get(roomId);
  if (!room) {
    console.warn(`[ws] broadcast skipped, room missing: ${roomId}`);
    return;
  }
  const payload = JSON.stringify(message);
  for (const client of room.clients.values()) {
    if (client.ws === excludeWs) continue;
    if (client.ws.readyState === WebSocket.OPEN) {
      client.ws.send(payload);
    }
  }
}

// ─── Persistence ─────────────────────────────────────────────────────────────

export function persistRoomNow(roomId: string): void {
  const room = rooms.get(roomId);
  if (!room) return;
  if (room.persistTimer) clearTimeout(room.persistTimer);
  room.persistTimer = null;
  saveCanvasData(room.id, room.elements).catch((err) => {
    console.error('[db] Failed to persist canvas', err);
  });
}

function schedulePersist(room: RoomState): void {
  if (room.persistTimer) clearTimeout(room.persistTimer);
  room.persistTimer = setTimeout(() => {
    room.persistTimer = null;
    saveCanvasData(room.id, room.elements).catch((err) => {
      console.error('[db] Failed to persist canvas', err);
    });
  }, 500);
}
