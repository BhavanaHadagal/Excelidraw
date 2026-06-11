import type { CreateRoomResponse, GetRoomResponse } from '@excelidraw/types';

const SERVER_URL =
  process.env['NEXT_PUBLIC_SERVER_URL'] ?? 'http://localhost:3001';

async function fetchJSON<T>(
  path: string,
  options?: RequestInit,
): Promise<T> {
  const res = await fetch(`${SERVER_URL}${path}`, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...options?.headers },
  });
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(
      (body as { error?: string }).error ?? `HTTP ${res.status}`,
    );
  }
  return res.json() as Promise<T>;
}

export async function createRoom(name: string): Promise<CreateRoomResponse> {
  return fetchJSON<CreateRoomResponse>('/api/rooms', {
    method: 'POST',
    body: JSON.stringify({ name }),
  });
}

export async function getRoom(roomId: string): Promise<GetRoomResponse> {
  return fetchJSON<GetRoomResponse>(`/api/rooms/${roomId}`);
}
