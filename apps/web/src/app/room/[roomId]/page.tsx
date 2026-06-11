'use client';

import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import { v4 as uuidv4 } from 'uuid';
import type { Tool, User, DrawingElement } from '@excelidraw/types';
import type { ClientMessage, ServerMessage } from '@excelidraw/types';
import { useWebSocket } from '@/hooks/useWebSocket';
import { CanvasEditor } from '@/components/Canvas/Canvas';
import type { CanvasHandle } from '@/components/Canvas/Canvas';
import { Toolbar } from '@/components/Canvas/Toolbar';
import { RoomHeader } from '@/components/ui/RoomHeader';
import { randomUserColor, randomUserName } from '@/lib/utils';

type SessionUser = { userId: string; userName: string; userColor: string };

// One identity per browser tab (sessionStorage is isolated per tab in Chrome/Edge)
function getOrCreateTabUser(): SessionUser {
  const stored = sessionStorage.getItem('excelidraw_tab_user');
  if (stored) return JSON.parse(stored) as SessionUser;
  const user: SessionUser = {
    userId: uuidv4(),
    userName: randomUserName(),
    userColor: randomUserColor(),
  };
  sessionStorage.setItem('excelidraw_tab_user', JSON.stringify(user));
  return user;
}

type PendingRemoteAction = (handle: CanvasHandle) => void;

export default function RoomPage() {
  const params = useParams<{ roomId: string }>();
  const roomId = params.roomId;

  const [tool, setTool] = useState<Tool>('pencil');
  const [strokeColor, setStrokeColor] = useState('#1e1e2e');
  const [fillColor, setFillColor] = useState('transparent');
  const [strokeWidth, setStrokeWidth] = useState(2);
  const [fontSize, setFontSize] = useState(20);

  const [roomName, setRoomName] = useState('');
  const [users, setUsers] = useState<User[]>([]);
  const [canUndo, setCanUndo] = useState(false);
  const [canRedo, setCanRedo] = useState(false);
  const [syncedElements, setSyncedElements] = useState<DrawingElement[] | null>(null);
  const [isRoomReady, setIsRoomReady] = useState(false);

  const { connected, send, onMessage } = useWebSocket();
  const canvasHandleRef = useRef<CanvasHandle | null>(null);
  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const joinedRef = useRef(false);
  const usersRef = useRef<User[]>([]);
  const pendingRemoteActionsRef = useRef<PendingRemoteAction[]>([]);
  const outboundQueueRef = useRef<ClientMessage[]>([]);
  const lastSyncKeyRef = useRef<string>('');
  const currentRoomIdRef = useRef(roomId);

  useEffect(() => {
    setSessionUser(getOrCreateTabUser());
  }, []);

  useEffect(() => {
    usersRef.current = users;
  }, [users]);

  const runRemoteAction = useCallback((action: PendingRemoteAction) => {
    const handle = canvasHandleRef.current;
    if (handle) {
      action(handle);
      return;
    }
    pendingRemoteActionsRef.current.push(action);
  }, []);

  const flushPendingRemoteActions = useCallback(() => {
    const handle = canvasHandleRef.current;
    if (!handle) return;
    const pending = [...pendingRemoteActionsRef.current];
    pendingRemoteActionsRef.current = [];
    for (const action of pending) {
      action(handle);
    }
  }, []);

  const sendToRoom = useCallback(
    (msg: ClientMessage) => {
      if (!isRoomReady && msg.type !== 'join_room') {
        outboundQueueRef.current.push(msg);
        return;
      }
      send(msg);
    },
    [isRoomReady, send],
  );

  useEffect(() => {
    if (!isRoomReady) return;
    const queued = [...outboundQueueRef.current];
    outboundQueueRef.current = [];
    for (const msg of queued) {
      send(msg);
    }
  }, [isRoomReady, send]);

  // ─── Keyboard shortcuts ───────────────────────────────────────────────────

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const ctrl = e.ctrlKey || e.metaKey;

      if (ctrl && e.key === 'z') { e.preventDefault(); canvasHandleRef.current?.undo(); }
      if (ctrl && (e.key === 'y' || (e.shiftKey && e.key === 'z'))) {
        e.preventDefault(); canvasHandleRef.current?.redo();
      }
      if (!ctrl) {
        const keyMap: Record<string, Tool> = {
          v: 'select', h: 'hand', p: 'pencil', r: 'rect',
          c: 'circle', l: 'line', t: 'text', e: 'eraser',
        };
        if (keyMap[e.key]) setTool(keyMap[e.key]!);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  // ─── Update undo/redo indicators ──────────────────────────────────────────

  useEffect(() => {
    const interval = setInterval(() => {
      const info = canvasHandleRef.current?.getUndoInfo();
      if (info) {
        setCanUndo(info.canUndo);
        setCanRedo(info.canRedo);
      }
    }, 200);
    return () => clearInterval(interval);
  }, []);

  // Re-join when room changes
  useEffect(() => {
    if (currentRoomIdRef.current !== roomId) {
      currentRoomIdRef.current = roomId;
      joinedRef.current = false;
      setIsRoomReady(false);
      lastSyncKeyRef.current = '';
      outboundQueueRef.current = [];
    }
  }, [roomId]);

  // Re-join after reconnect without wiping the visible canvas
  useEffect(() => {
    if (!connected || !sessionUser) {
      if (!connected) {
        joinedRef.current = false;
        outboundQueueRef.current = [];
      }
      return;
    }
    if (joinedRef.current) return;

    joinedRef.current = true;
    send({
      type: 'join_room',
      roomId,
      userId: sessionUser.userId,
      userName: sessionUser.userName,
      userColor: sessionUser.userColor,
    });
  }, [connected, roomId, send, sessionUser]);

  // ─── Handle incoming server messages ──────────────────────────────────────

  useEffect(() => {
    const unsub = onMessage((msg: ServerMessage) => {
      switch (msg.type) {
        case 'room_state': {
          const syncKey = JSON.stringify(msg.elements);
          setRoomName(msg.roomName);
          setUsers(msg.users);
          setIsRoomReady(true);
          if (syncKey !== lastSyncKeyRef.current) {
            lastSyncKeyRef.current = syncKey;
            setSyncedElements([...msg.elements]);
          }
          break;
        }

        case 'draw_start':
          runRemoteAction((handle) => handle.applyRemoteDrawStart(msg.element));
          break;

        case 'draw_update':
          runRemoteAction((handle) => handle.applyRemoteDrawUpdate(msg.element));
          break;

        case 'draw_end':
          runRemoteAction((handle) => handle.applyRemoteDrawEnd(msg.element));
          break;

        case 'erase_elements':
          runRemoteAction((handle) => handle.applyRemoteErase(msg.elementIds));
          break;

        case 'clear_canvas':
          runRemoteAction((handle) => handle.applyRemoteClear());
          break;

        case 'user_joined':
          setUsers((prev) => {
            if (prev.some((u) => u.id === msg.user.id)) return prev;
            return [...prev, msg.user];
          });
          break;

        case 'user_left':
          setUsers((prev) => prev.filter((u) => u.id !== msg.userId));
          break;

        case 'error':
          console.error('[ws] Server error:', msg.message);
          break;
      }
    });
    return unsub;
  }, [onMessage, runRemoteAction]);

  // ─── Canvas callbacks (local → server) ───────────────────────────────────

  const canvasCallbacks = {
    onDrawStart: useCallback((el: DrawingElement) => {
      sendToRoom({ type: 'draw_start', roomId, element: el });
    }, [sendToRoom, roomId]),

    onDrawUpdate: useCallback((el: DrawingElement) => {
      sendToRoom({ type: 'draw_update', roomId, element: el });
    }, [sendToRoom, roomId]),

    onDrawEnd: useCallback((el: DrawingElement) => {
      sendToRoom({ type: 'draw_end', roomId, element: el });
    }, [sendToRoom, roomId]),

    onErase: useCallback((ids: string[]) => {
      sendToRoom({ type: 'erase_elements', roomId, elementIds: ids });
    }, [sendToRoom, roomId]),

    onClear: useCallback(() => {
      if (!sessionUser) return;
      sendToRoom({ type: 'clear_canvas', roomId, userId: sessionUser.userId });
    }, [sendToRoom, roomId, sessionUser]),
  };

  const handleClear = useCallback(() => {
    canvasHandleRef.current?.clearCanvas();
  }, []);

  const handleExport = useCallback(() => {
    canvasHandleRef.current?.exportPNG();
  }, []);

  const handleUndo = useCallback(() => {
    canvasHandleRef.current?.undo();
  }, []);

  const handleRedo = useCallback(() => {
    canvasHandleRef.current?.redo();
  }, []);

  return (
    <div className="flex flex-col h-screen overflow-hidden bg-white">
      <RoomHeader
        roomName={roomName}
        roomId={roomId}
        users={users}
        connected={connected}
      />

      <Toolbar
        tool={tool}
        onToolChange={setTool}
        strokeColor={strokeColor}
        onStrokeColorChange={setStrokeColor}
        fillColor={fillColor}
        onFillColorChange={setFillColor}
        strokeWidth={strokeWidth}
        onStrokeWidthChange={setStrokeWidth}
        fontSize={fontSize}
        onFontSizeChange={setFontSize}
        onUndo={handleUndo}
        onRedo={handleRedo}
        onClear={handleClear}
        onExport={handleExport}
        canUndo={canUndo}
        canRedo={canRedo}
      />

      <div className="relative flex flex-1 overflow-hidden">
      <CanvasEditor
        drawingProps={{
          tool,
          strokeColor,
          fillColor,
          strokeWidth,
          fontSize,
          userId: sessionUser?.userId ?? '',
        }}
          callbacks={canvasCallbacks}
          canvasHandle={canvasHandleRef}
          syncedElements={syncedElements}
          onCanvasReady={flushPendingRemoteActions}
        />

        {(!sessionUser || !isRoomReady) && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-white/70 backdrop-blur-sm">
            <div className="flex items-center gap-3 rounded-xl border border-gray-200 bg-white px-5 py-3 shadow-sm">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-violet-600 border-t-transparent" />
              <span className="text-sm text-gray-600">Syncing workspace…</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
