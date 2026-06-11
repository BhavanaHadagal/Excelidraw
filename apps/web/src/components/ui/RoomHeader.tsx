'use client';

import React, { useState } from 'react';
import type { User } from '@excelidraw/types';

interface RoomHeaderProps {
  roomName: string;
  roomId: string;
  users: User[];
  connected: boolean;
}

export const RoomHeader: React.FC<RoomHeaderProps> = ({
  roomName,
  roomId,
  users,
  connected,
}) => {
  const [copied, setCopied] = useState(false);

  const copyRoomId = () => {
    navigator.clipboard.writeText(roomId).catch(() => undefined);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex items-center justify-between px-4 py-2.5 bg-white border-b border-gray-200">
      {/* Left: logo + room name */}
      <div className="flex items-center gap-3">
        <a href="/" className="flex items-center gap-1.5">
          <div className="w-6 h-6 rounded bg-violet-600 flex items-center justify-center">
            <svg className="w-3.5 h-3.5 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
            </svg>
          </div>
          <span className="text-sm font-semibold text-gray-700 hidden sm:inline">Excelidraw</span>
        </a>
        <span className="text-gray-300">/</span>
        <span className="text-sm font-medium text-gray-900 truncate max-w-[200px]">
          {roomName || 'Untitled Room'}
        </span>
      </div>

      {/* Right: room id copy + users + status */}
      <div className="flex items-center gap-3">
        <button
          onClick={copyRoomId}
          title="Copy room ID to share"
          className="flex items-center gap-1.5 text-xs text-gray-500 border border-gray-200 rounded-md px-2.5 py-1.5 hover:bg-gray-50 transition-colors"
        >
          <svg className="w-3.5 h-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          {copied ? 'Copied!' : 'Share'}
        </button>

        {/* User avatars */}
        <div className="flex items-center -space-x-1.5">
          {users.slice(0, 5).map((user) => (
            <div
              key={user.id}
              title={user.name}
              className="w-7 h-7 rounded-full border-2 border-white flex items-center justify-center text-white text-xs font-semibold shadow-sm"
              style={{ backgroundColor: user.color }}
            >
              {user.name.charAt(0).toUpperCase()}
            </div>
          ))}
          {users.length > 5 && (
            <div className="w-7 h-7 rounded-full border-2 border-white bg-gray-200 flex items-center justify-center text-xs font-medium text-gray-600 shadow-sm">
              +{users.length - 5}
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span
            className={[
              'w-2 h-2 rounded-full',
              connected ? 'bg-green-500' : 'bg-gray-300',
            ].join(' ')}
          />
          <span className="text-gray-500 hidden sm:inline">
            {connected
              ? `${users.length} online`
              : 'Connecting…'}
          </span>
        </div>
      </div>
    </div>
  );
};
