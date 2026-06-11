// ─── Geometry ────────────────────────────────────────────────────────────────

export type Point = {
  x: number;
  y: number;
};

// ─── Drawing Tools ────────────────────────────────────────────────────────────

export type Tool =
  | 'select'
  | 'hand'
  | 'pencil'
  | 'rect'
  | 'circle'
  | 'line'
  | 'text'
  | 'eraser';

// ─── Drawing Elements ─────────────────────────────────────────────────────────

export type BaseElement = {
  id: string;
  userId: string;
  strokeColor: string;
  strokeWidth: number;
  opacity: number;
};

export type PencilElement = BaseElement & {
  type: 'pencil';
  points: Point[];
};

export type RectElement = BaseElement & {
  type: 'rect';
  x: number;
  y: number;
  width: number;
  height: number;
  fillColor: string;
};

export type CircleElement = BaseElement & {
  type: 'circle';
  cx: number;
  cy: number;
  rx: number;
  ry: number;
  fillColor: string;
};

export type LineElement = BaseElement & {
  type: 'line';
  x1: number;
  y1: number;
  x2: number;
  y2: number;
};

export type TextElement = BaseElement & {
  type: 'text';
  x: number;
  y: number;
  text: string;
  fontSize: number;
};

export type DrawingElement =
  | PencilElement
  | RectElement
  | CircleElement
  | LineElement
  | TextElement;

// ─── Users & Rooms ────────────────────────────────────────────────────────────

export type User = {
  id: string;
  name: string;
  color: string;
};

export type Room = {
  id: string;
  name: string;
  createdAt: string;
};

export type RemoteCursor = {
  userId: string;
  x: number;
  y: number;
  color: string;
  name: string;
};

// ─── WebSocket Messages (Client → Server) ─────────────────────────────────────

export type ClientMessage =
  | {
      type: 'join_room';
      roomId: string;
      userId: string;
      userName: string;
      userColor: string;
    }
  | { type: 'leave_room'; roomId: string; userId: string }
  | { type: 'draw_start'; roomId: string; element: DrawingElement }
  | { type: 'draw_update'; roomId: string; element: DrawingElement }
  | { type: 'draw_end'; roomId: string; element: DrawingElement }
  | { type: 'erase_elements'; roomId: string; elementIds: string[] }
  | { type: 'clear_canvas'; roomId: string; userId: string }
  | { type: 'cursor_move'; roomId: string; userId: string; x: number; y: number }
  | { type: 'ping' };

// ─── WebSocket Messages (Server → Client) ─────────────────────────────────────

export type ServerMessage =
  | {
      type: 'room_state';
      elements: DrawingElement[];
      users: User[];
      roomName: string;
    }
  | { type: 'draw_start'; element: DrawingElement; userId: string }
  | { type: 'draw_update'; element: DrawingElement; userId: string }
  | { type: 'draw_end'; element: DrawingElement; userId: string }
  | { type: 'erase_elements'; elementIds: string[] }
  | { type: 'clear_canvas' }
  | { type: 'user_joined'; user: User }
  | { type: 'user_left'; userId: string }
  | { type: 'cursor_move'; userId: string; x: number; y: number }
  | { type: 'error'; message: string }
  | { type: 'pong' };

// ─── API Response Types ───────────────────────────────────────────────────────

export type CreateRoomRequest = {
  name: string;
};

export type CreateRoomResponse = {
  room: Room;
};

export type GetRoomResponse = {
  room: Room;
};
