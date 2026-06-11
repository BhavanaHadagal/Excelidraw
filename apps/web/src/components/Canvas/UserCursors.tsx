'use client';

import React from 'react';
import type { RemoteCursor } from '@excelidraw/types';

interface UserCursorsProps {
  cursors: RemoteCursor[];
  canvasWidth: number;
  canvasHeight: number;
  containerRef: React.RefObject<HTMLDivElement | null>;
}

export const UserCursors: React.FC<UserCursorsProps> = ({
  cursors,
  canvasWidth,
  canvasHeight,
  containerRef,
}) => {
  const container = containerRef.current;
  if (!container) return null;

  const rect = container.getBoundingClientRect();
  const scaleX = rect.width / canvasWidth;
  const scaleY = rect.height / canvasHeight;

  return (
    <>
      {cursors.map((cursor) => (
        <div
          key={cursor.userId}
          className="pointer-events-none absolute transition-transform duration-75"
          style={{
            left: cursor.x * scaleX,
            top: cursor.y * scaleY,
            transform: 'translate(-2px, -2px)',
            zIndex: 20,
          }}
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 20 20"
            fill={cursor.color}
            className="drop-shadow-sm"
          >
            <path d="M5.5 3.21V15l2.5-2.5 2.19 4.89 1.83-.82-2.19-4.89H14L5.5 3.21z" />
          </svg>
          <div
            className="mt-0.5 px-1.5 py-0.5 rounded text-white text-xs font-medium whitespace-nowrap shadow-sm"
            style={{ backgroundColor: cursor.color }}
          >
            {cursor.name}
          </div>
        </div>
      ))}
    </>
  );
};
