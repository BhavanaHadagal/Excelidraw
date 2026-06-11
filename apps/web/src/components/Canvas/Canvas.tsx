'use client';

import React, { useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import type { DrawingElement, Tool } from '@excelidraw/types';
import type { DrawingProps, CanvasCallbacks } from '@/hooks/useCanvas';
import { useCanvas } from '@/hooks/useCanvas';

interface CanvasEditorProps {
  drawingProps: DrawingProps;
  callbacks: CanvasCallbacks;
  canvasHandle: React.MutableRefObject<CanvasHandle | null>;
  syncedElements: DrawingElement[] | null;
  onCanvasReady?: () => void;
}

export type CanvasHandle = {
  loadElements: ReturnType<typeof useCanvas>['loadElements'];
  applyRemoteDrawStart: ReturnType<typeof useCanvas>['applyRemoteDrawStart'];
  applyRemoteDrawUpdate: ReturnType<typeof useCanvas>['applyRemoteDrawUpdate'];
  applyRemoteDrawEnd: ReturnType<typeof useCanvas>['applyRemoteDrawEnd'];
  applyRemoteErase: ReturnType<typeof useCanvas>['applyRemoteErase'];
  applyRemoteClear: ReturnType<typeof useCanvas>['applyRemoteClear'];
  undo: ReturnType<typeof useCanvas>['undo'];
  redo: ReturnType<typeof useCanvas>['redo'];
  clearCanvas: ReturnType<typeof useCanvas>['clearCanvas'];
  exportPNG: ReturnType<typeof useCanvas>['exportPNG'];
  getUndoInfo: () => { canUndo: boolean; canRedo: boolean };
};

function getCanvasCursor(
  tool: Tool,
  isPanning: boolean,
  isSpacePressed: boolean,
): string {
  // Use high-contrast cursors that stay visible on white backgrounds (Windows)
  if (isPanning) return 'move';
  if (tool === 'hand' || isSpacePressed) return 'all-scroll';
  const map: Record<Tool, string> = {
    select: 'default',
    hand: 'all-scroll',
    pencil: 'crosshair',
    rect: 'crosshair',
    circle: 'crosshair',
    line: 'crosshair',
    text: 'text',
    eraser: 'cell',
  };
  return map[tool];
}

export const CanvasEditor: React.FC<CanvasEditorProps> = ({
  drawingProps,
  callbacks,
  canvasHandle,
  syncedElements,
  onCanvasReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const panLayerRef = useRef<HTMLDivElement>(null);
  const lastSyncedKeyRef = useRef<string>('');

  const {
    state,
    viewport,
    isPanning,
    isSpacePressed,
    render,
    handleMouseDown,
    handleMouseMove,
    handleMouseUp,
    handleClick,
    handleDoubleClick,
    loadElements,
    applyRemoteDrawStart,
    applyRemoteDrawUpdate,
    applyRemoteDrawEnd,
    applyRemoteErase,
    applyRemoteClear,
    undo,
    redo,
    clearCanvas,
    exportPNG,
  } = useCanvas(canvasRef, drawingProps, callbacks);

  const cursor = getCanvasCursor(
    drawingProps.tool,
    isPanning,
    isSpacePressed,
  );

  // Expose handle to parent as early as possible
  useLayoutEffect(() => {
    canvasHandle.current = {
      loadElements,
      applyRemoteDrawStart,
      applyRemoteDrawUpdate,
      applyRemoteDrawEnd,
      applyRemoteErase,
      applyRemoteClear,
      undo,
      redo,
      clearCanvas,
      exportPNG,
      getUndoInfo: () => ({
        canUndo: state.undoStack.length > 0,
        canRedo: state.redoStack.length > 0,
      }),
    };
  }, [
    loadElements,
    applyRemoteDrawStart,
    applyRemoteDrawUpdate,
    applyRemoteDrawEnd,
    applyRemoteErase,
    applyRemoteClear,
    undo,
    redo,
    clearCanvas,
    exportPNG,
    state.undoStack.length,
    state.redoStack.length,
    canvasHandle,
  ]);

  useLayoutEffect(() => {
    onCanvasReady?.();
  }, [onCanvasReady]);

  // Apply authoritative room snapshot from server
  useEffect(() => {
    if (syncedElements === null) return;
    const syncKey = JSON.stringify(syncedElements);
    if (syncKey === lastSyncedKeyRef.current) return;
    lastSyncedKeyRef.current = syncKey;
    loadElements(syncedElements);
  }, [syncedElements, loadElements]);

  // Re-render canvas whenever element state changes
  useEffect(() => {
    render();
  }, [state.elements, state.selectedId, render]);

  // Resize canvas to fill container
  const resizeCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const { width, height } = container.getBoundingClientRect();
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
      render();
    }
  }, [render]);

  useEffect(() => {
    resizeCanvas();
    const obs = new ResizeObserver(resizeCanvas);
    if (containerRef.current) obs.observe(containerRef.current);
    return () => obs.disconnect();
  }, [resizeCanvas]);

  return (
    <div
      ref={containerRef}
      className="relative flex-1 overflow-hidden bg-gray-50 touch-none"
      style={{ cursor }}
    >
      <div
        ref={panLayerRef}
        className="absolute inset-0"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px)`,
          willChange: isPanning ? 'transform' : 'auto',
        }}
      >
        {/* Dot-grid background */}
        <div
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage:
              'radial-gradient(circle, #d1d5db 1px, transparent 1px)',
            backgroundSize: '24px 24px',
          }}
        />

        <canvas
          ref={canvasRef}
          className="absolute inset-0 block h-full w-full"
          style={{ cursor }}
          onMouseDown={handleMouseDown}
          onMouseMove={handleMouseMove}
          onMouseUp={handleMouseUp}
          onClick={handleClick}
          onDoubleClick={handleDoubleClick}
          onMouseLeave={handleMouseUp}
          onContextMenu={(e) => e.preventDefault()}
        />
      </div>
    </div>
  );
};
