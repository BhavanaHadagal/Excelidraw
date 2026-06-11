'use client';

import { useEffect, useCallback, useState } from 'react';
import type { ClientMessage, ServerMessage } from '@excelidraw/types';
import { wsClient } from '@/lib/ws-client';

type MessageHandler = (msg: ServerMessage) => void;

type UseWebSocketReturn = {
  connected: boolean;
  send: (msg: ClientMessage) => void;
  onMessage: (handler: MessageHandler) => () => void;
};

export function useWebSocket(): UseWebSocketReturn {
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const unsubscribe = wsClient.subscribe(setConnected);

    const pingInterval = setInterval(() => {
      wsClient.send({ type: 'ping' });
    }, 25_000);

    return () => {
      clearInterval(pingInterval);
      unsubscribe();
    };
  }, []);

  const send = useCallback((msg: ClientMessage) => {
    wsClient.send(msg);
  }, []);

  const onMessage = useCallback((handler: MessageHandler) => {
    return wsClient.onMessage(handler);
  }, []);

  return { connected, send, onMessage };
}
