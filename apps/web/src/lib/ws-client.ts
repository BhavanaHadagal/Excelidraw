import type { ClientMessage, ServerMessage } from '@excelidraw/types';

type MessageHandler = (msg: ServerMessage) => void;
type ConnectionListener = (connected: boolean) => void;

const WS_URL =
  (typeof window !== 'undefined'
    ? process.env['NEXT_PUBLIC_WS_URL']
    : undefined) ?? 'ws://localhost:3001';

class WebSocketClient {
  private ws: WebSocket | null = null;
  private handlers = new Set<MessageHandler>();
  private listeners = new Set<ConnectionListener>();
  private outboundQueue: ClientMessage[] = [];
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private subscribers = 0;
  private intentionallyClosed = false;

  subscribe(listener: ConnectionListener): () => void {
    this.subscribers += 1;
    this.listeners.add(listener);

    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
    } else if (this.ws.readyState === WebSocket.OPEN) {
      listener(true);
    }

    return () => {
      this.subscribers -= 1;
      this.listeners.delete(listener);
      if (this.subscribers === 0) {
        this.disconnect();
      }
    };
  }

  onMessage(handler: MessageHandler): () => void {
    this.handlers.add(handler);
    return () => {
      this.handlers.delete(handler);
    };
  }

  send(msg: ClientMessage): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
      return;
    }
    this.outboundQueue.push(msg);
    if (!this.ws || this.ws.readyState === WebSocket.CLOSED) {
      this.connect();
    }
  }

  private connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN || this.ws?.readyState === WebSocket.CONNECTING) {
      return;
    }

    this.intentionallyClosed = false;
    const ws = new WebSocket(`${WS_URL}/ws`);
    this.ws = ws;

    ws.onopen = () => {
      this.notifyConnection(true);
      const queued = [...this.outboundQueue];
      this.outboundQueue = [];
      for (const msg of queued) {
        ws.send(JSON.stringify(msg));
      }
    };

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string) as ServerMessage;
        for (const handler of this.handlers) {
          handler(msg);
        }
      } catch {
        // ignore malformed payloads
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.notifyConnection(false);
      if (!this.intentionallyClosed && this.subscribers > 0) {
        this.reconnectTimer = setTimeout(() => this.connect(), 1500);
      }
    };

    ws.onerror = () => {
      ws.close();
    };
  }

  private disconnect(): void {
    this.intentionallyClosed = true;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
    this.notifyConnection(false);
  }

  private notifyConnection(connected: boolean): void {
    for (const listener of this.listeners) {
      listener(connected);
    }
  }
}

export const wsClient = new WebSocketClient();
