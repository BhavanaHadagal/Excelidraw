import WebSocket from 'ws';
import { v4 as uuidv4 } from 'uuid';
import { ClientMessage, ServerMessage, User } from '@excelidraw/types';
import { getOrCreateRoom } from './db';
import {
  getOrCreateRoomState,
  getRoomState,
  addClientToRoom,
  removeClientFromRoom,
  upsertElement,
  eraseElements,
  clearRoomCanvas,
  broadcastToRoom,
  getRoomElements,
  persistRoomNow,
} from './rooms';

type ClientMeta = {
  connectionId: string;
  userId: string;
  userName: string;
  userColor: string;
  roomId: string;
};

const clientMeta = new WeakMap<WebSocket, ClientMeta>();
const roomUsers = new Map<string, Map<string, User>>();

function getRoomUserMap(roomId: string): Map<string, User> {
  if (!roomUsers.has(roomId)) roomUsers.set(roomId, new Map());
  return roomUsers.get(roomId)!;
}

function syncRoomUsers(roomId: string): void {
  const room = getRoomUserMap(roomId);
  if (room.size === 0) {
    roomUsers.delete(roomId);
  }
}

function sendRoomState(
  roomId: string,
  ws: WebSocket,
  excludeSender = false,
): void {
  const room = getRoomState(roomId);
  if (!room) return;

  const state: ServerMessage = {
    type: 'room_state',
    elements: getRoomElements(roomId),
    users: Array.from(getRoomUserMap(roomId).values()),
    roomName: room.name,
  };

  if (excludeSender) {
    broadcastToRoom(roomId, state, ws);
    return;
  }

  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(state));
  }
}

export function handleConnection(ws: WebSocket): void {
  ws.on('message', (raw) => {
    let msg: ClientMessage;
    try {
      msg = JSON.parse(raw.toString()) as ClientMessage;
    } catch {
      return;
    }
    handleMessage(ws, msg);
  });

  ws.on('close', () => {
    const meta = clientMeta.get(ws);
    if (!meta) return;
    handleDisconnect(ws, meta);
  });

  ws.on('error', (err) => {
    console.error('[ws] Client error', err.message);
  });
}

async function handleMessage(
  ws: WebSocket,
  msg: ClientMessage,
): Promise<void> {
  try {
    switch (msg.type) {
      case 'ping': {
        const pong: ServerMessage = { type: 'pong' };
        ws.send(JSON.stringify(pong));
        break;
      }

      case 'join_room': {
        const { roomId, userId, userName, userColor } = msg;

        const existingMeta = clientMeta.get(ws);
        if (existingMeta && existingMeta.roomId !== roomId) {
          removeClientFromRoom(existingMeta.roomId, existingMeta.connectionId);
          getRoomUserMap(existingMeta.roomId).delete(existingMeta.userId);
          syncRoomUsers(existingMeta.roomId);
        }

        const connectionId = existingMeta?.connectionId ?? uuidv4();

        // Register client immediately so draw events are never dropped during DB load
        clientMeta.set(ws, {
          connectionId,
          userId,
          userName,
          userColor,
          roomId,
        });

        getOrCreateRoomState(roomId, `Room ${roomId.slice(0, 8)}`, []);
        addClientToRoom(roomId, userId, ws, connectionId);

        const user: User = { id: userId, name: userName, color: userColor };
        getRoomUserMap(roomId).set(userId, user);

        const { name: roomName, canvasData } = await getOrCreateRoom(
          roomId,
          `Room ${roomId.slice(0, 8)}`,
        );

        const roomState = getOrCreateRoomState(roomId, roomName, canvasData);
        roomState.name = roomName;
        if (
          roomState.elements.length === 0 &&
          canvasData.length > 0
        ) {
          roomState.elements = canvasData;
        }

        const elements = getRoomElements(roomId);
        const users = Array.from(getRoomUserMap(roomId).values());

        const state: ServerMessage = {
          type: 'room_state',
          elements,
          users,
          roomName,
        };
        ws.send(JSON.stringify(state));

        const joined: ServerMessage = { type: 'user_joined', user };
        broadcastToRoom(roomId, joined, ws);
        break;
      }

      case 'draw_start': {
        const { roomId, element } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        const out: ServerMessage = {
          type: 'draw_start',
          element,
          userId: meta.userId,
        };
        broadcastToRoom(roomId, out, ws);
        break;
      }

      case 'draw_update': {
        const { roomId, element } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        const out: ServerMessage = {
          type: 'draw_update',
          element,
          userId: meta.userId,
        };
        broadcastToRoom(roomId, out, ws);
        break;
      }

      case 'draw_end': {
        const { roomId, element } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        upsertElement(roomId, element);
        persistRoomNow(roomId);
        const out: ServerMessage = {
          type: 'draw_end',
          element,
          userId: meta.userId,
        };
        broadcastToRoom(roomId, out, ws);
        sendRoomState(roomId, ws, true);
        break;
      }

      case 'erase_elements': {
        const { roomId, elementIds } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        eraseElements(roomId, elementIds);
        persistRoomNow(roomId);
        const out: ServerMessage = { type: 'erase_elements', elementIds };
        broadcastToRoom(roomId, out, ws);
        sendRoomState(roomId, ws, true);
        break;
      }

      case 'clear_canvas': {
        const { roomId } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        clearRoomCanvas(roomId);
        persistRoomNow(roomId);
        const out: ServerMessage = { type: 'clear_canvas' };
        broadcastToRoom(roomId, out, ws);
        sendRoomState(roomId, ws, true);
        break;
      }

      case 'cursor_move': {
        const { roomId, userId, x, y } = msg;
        const meta = clientMeta.get(ws);
        if (!meta || meta.roomId !== roomId) break;
        const out: ServerMessage = { type: 'cursor_move', userId, x, y };
        broadcastToRoom(roomId, out, ws);
        break;
      }

      case 'leave_room': {
        const meta = clientMeta.get(ws);
        if (meta) handleDisconnect(ws, meta);
        break;
      }
    }
  } catch (err) {
    console.error('[ws] Handler error', err);
    const error: ServerMessage = {
      type: 'error',
      message: 'Internal server error',
    };
    if (ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(error));
    }
  }
}

function handleDisconnect(ws: WebSocket, meta: ClientMeta): void {
  const { userId, roomId, connectionId } = meta;
  removeClientFromRoom(roomId, connectionId);
  clientMeta.delete(ws);

  const room = getRoomState(roomId);
  const userStillConnected = room
    ? Array.from(room.clients.values()).some((client) => client.userId === userId)
    : false;

  if (!userStillConnected) {
    getRoomUserMap(roomId).delete(userId);
    syncRoomUsers(roomId);

    const out: ServerMessage = { type: 'user_left', userId };
    broadcastToRoom(roomId, out);
  }

  console.info(`[ws] Connection ${connectionId} left room ${roomId}`);
}
