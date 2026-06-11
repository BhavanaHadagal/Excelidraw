'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@excelidraw/ui';
import { Input } from '@excelidraw/ui';
import { Modal } from '@excelidraw/ui';
import { createRoom } from '@/lib/api';

export default function LandingPage() {
  const router = useRouter();

  const [createOpen, setCreateOpen] = useState(false);
  const [joinOpen, setJoinOpen] = useState(false);
  const [roomName, setRoomName] = useState('');
  const [joinRoomId, setJoinRoomId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!roomName.trim()) {
      setError('Please enter a room name');
      return;
    }
    setLoading(true);
    try {
      const { room } = await createRoom(roomName.trim());
      router.push(`/room/${room.id}`);
    } catch {
      setError('Failed to create room. Is the server running?');
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const id = joinRoomId.trim();
    if (!id) {
      setError('Please enter a room ID');
      return;
    }
    router.push(`/room/${id}`);
  };

  return (
    <main className="min-h-screen bg-gradient-to-br from-violet-50 via-white to-indigo-50 flex flex-col">
      {/* Header */}
      <header className="flex items-center justify-between px-8 py-5 border-b border-gray-200/60 bg-white/70 backdrop-blur-sm">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-violet-600 flex items-center justify-center">
            <svg
              className="w-5 h-5 text-white"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
          </div>
          <span className="text-xl font-bold text-gray-900">Excelidraw</span>
        </div>
        <span className="text-sm text-gray-500">
          Real-time collaborative whiteboard
        </span>
      </header>

      {/* Hero */}
      <div className="flex-1 flex flex-col items-center justify-center px-4 text-center gap-8">
        <div className="max-w-2xl">
          <h1 className="text-5xl font-extrabold text-gray-900 leading-tight mb-4">
            Draw. Collaborate.{' '}
            <span className="text-violet-600">Create together.</span>
          </h1>
          <p className="text-xl text-gray-500 leading-relaxed">
            A real-time whiteboard for teams. Sketch ideas, annotate diagrams,
            and collaborate with your team — no sign-up required.
          </p>
        </div>

        <div className="flex items-center gap-4">
          <Button size="lg" onClick={() => setCreateOpen(true)}>
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M12 4v16m8-8H4"
              />
            </svg>
            Create Room
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => setJoinOpen(true)}
          >
            <svg
              className="w-5 h-5"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M11 16l-4-4m0 0l4-4m-4 4h14"
              />
            </svg>
            Join Room
          </Button>
        </div>

        {/* Feature Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5 mt-4 max-w-3xl w-full">
          {[
            {
              icon: '🎨',
              title: 'Rich Drawing Tools',
              desc: 'Pencil, shapes, lines, text, eraser and select tools',
            },
            {
              icon: '⚡',
              title: 'Real-time Sync',
              desc: "See everyone's cursor and strokes instantly via WebSockets",
            },
            {
              icon: '💾',
              title: 'Auto-saved',
              desc: 'Your canvas is persisted to the database automatically',
            },
          ].map((f) => (
            <div
              key={f.title}
              className="bg-white/80 rounded-2xl border border-gray-200 p-5 text-left shadow-sm"
            >
              <div className="text-3xl mb-3">{f.icon}</div>
              <h3 className="font-semibold text-gray-900 mb-1">{f.title}</h3>
              <p className="text-sm text-gray-500">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Create Room Modal */}
      <Modal
        open={createOpen}
        onClose={() => {
          setCreateOpen(false);
          setRoomName('');
          setError('');
        }}
        title="Create a new room"
      >
        <form onSubmit={handleCreate} className="flex flex-col gap-4">
          <Input
            label="Room name"
            placeholder="e.g. Team Sprint Board"
            value={roomName}
            onChange={(e) => setRoomName(e.target.value)}
            autoFocus
            error={error}
          />
          <Button type="submit" loading={loading} className="w-full">
            Create &amp; Open
          </Button>
        </form>
      </Modal>

      {/* Join Room Modal */}
      <Modal
        open={joinOpen}
        onClose={() => {
          setJoinOpen(false);
          setJoinRoomId('');
          setError('');
        }}
        title="Join existing room"
      >
        <form onSubmit={handleJoin} className="flex flex-col gap-4">
          <Input
            label="Room ID"
            placeholder="Paste the room ID here"
            value={joinRoomId}
            onChange={(e) => setJoinRoomId(e.target.value)}
            autoFocus
            error={error}
          />
          <Button type="submit" className="w-full">
            Join Room
          </Button>
        </form>
      </Modal>
    </main>
  );
}
