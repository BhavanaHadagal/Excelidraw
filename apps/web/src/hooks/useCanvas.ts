'use client';

import { useReducer, useCallback, useRef, useState, useEffect } from 'react';
import { v4 as uuidv4 } from 'uuid';
import type {
  DrawingElement,
  Tool,
  PencilElement,
  RectElement,
  CircleElement,
  LineElement,
  TextElement,
} from '@excelidraw/types';
import {
  renderElements,
  renderElement,
  hitTestElement,
  moveElement,
  findTextElementAtPoint,
  measureTextElement,
} from '@/lib/drawing';

// ─── State ────────────────────────────────────────────────────────────────────

type CanvasState = {
  elements: DrawingElement[];
  selectedId: string | null;
  undoStack: DrawingElement[][];
  redoStack: DrawingElement[][];
};

type CanvasAction =
  | { type: 'LOAD'; elements: DrawingElement[] }
  | { type: 'COMMIT'; element: DrawingElement }
  | { type: 'UPDATE_LIVE'; element: DrawingElement }
  | { type: 'REMOVE'; ids: string[] }
  | { type: 'CLEAR' }
  | { type: 'UNDO' }
  | { type: 'REDO' }
  | { type: 'SELECT'; id: string | null }
  | { type: 'MOVE_SELECTED'; dx: number; dy: number };

function canvasReducer(state: CanvasState, action: CanvasAction): CanvasState {
  switch (action.type) {
    case 'LOAD':
      return {
        ...state,
        elements: action.elements,
        undoStack: [],
        redoStack: [],
      };

    case 'COMMIT': {
      const elements = [
        ...state.elements.filter((e) => e.id !== action.element.id),
        action.element,
      ];
      return {
        ...state,
        elements,
        undoStack: [...state.undoStack, state.elements],
        redoStack: [],
      };
    }

    case 'UPDATE_LIVE': {
      const exists = state.elements.some((e) => e.id === action.element.id);
      if (exists) {
        return {
          ...state,
          elements: state.elements.map((e) =>
            e.id === action.element.id ? action.element : e,
          ),
        };
      }
      return { ...state, elements: [...state.elements, action.element] };
    }

    case 'REMOVE': {
      const idSet = new Set(action.ids);
      return {
        ...state,
        elements: state.elements.filter((e) => !idSet.has(e.id)),
        undoStack: [...state.undoStack, state.elements],
        redoStack: [],
      };
    }

    case 'CLEAR':
      return {
        ...state,
        elements: [],
        undoStack: [...state.undoStack, state.elements],
        redoStack: [],
        selectedId: null,
      };

    case 'UNDO': {
      if (state.undoStack.length === 0) return state;
      const prev = state.undoStack[state.undoStack.length - 1]!;
      return {
        ...state,
        elements: prev,
        undoStack: state.undoStack.slice(0, -1),
        redoStack: [...state.redoStack, state.elements],
        selectedId: null,
      };
    }

    case 'REDO': {
      if (state.redoStack.length === 0) return state;
      const next = state.redoStack[state.redoStack.length - 1]!;
      return {
        ...state,
        elements: next,
        undoStack: [...state.undoStack, state.elements],
        redoStack: state.redoStack.slice(0, -1),
        selectedId: null,
      };
    }

    case 'SELECT':
      return { ...state, selectedId: action.id };

    case 'MOVE_SELECTED': {
      if (!state.selectedId) return state;
      const elements = state.elements.map((e) =>
        e.id === state.selectedId
          ? moveElement(e, action.dx, action.dy)
          : e,
      );
      return { ...state, elements };
    }

    default:
      return state;
  }
}

const initialState: CanvasState = {
  elements: [],
  selectedId: null,
  undoStack: [],
  redoStack: [],
};

// ─── Drawing Props ────────────────────────────────────────────────────────────

export type DrawingProps = {
  tool: Tool;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  fontSize: number;
  userId: string;
};

export type CanvasCallbacks = {
  onDrawStart?: (el: DrawingElement) => void;
  onDrawUpdate?: (el: DrawingElement) => void;
  onDrawEnd?: (el: DrawingElement) => void;
  onErase?: (ids: string[]) => void;
  onClear?: () => void;
  onCursorMove?: (x: number, y: number) => void;
};

// ─── Hook ─────────────────────────────────────────────────────────────────────

export function useCanvas(
  canvasRef: React.RefObject<HTMLCanvasElement | null>,
  props: DrawingProps,
  callbacks: CanvasCallbacks,
) {
  const [state, dispatch] = useReducer(canvasReducer, initialState);

  const drawingRef = useRef(false);
  const currentElementRef = useRef<DrawingElement | null>(null);
  const startPointRef = useRef<{ x: number; y: number } | null>(null);
  const selectDragRef = useRef<{ startX: number; startY: number } | null>(null);
  const textInputRef = useRef<HTMLTextAreaElement | null>(null);
  const textEditorCommitRef = useRef<(() => void) | null>(null);
  const [editingTextId, setEditingTextId] = useState<string | null>(null);
  const [viewport, setViewport] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const [isSpacePressed, setIsSpacePressed] = useState(false);
  const isPanningRef = useRef(false);
  const isSpacePressedRef = useRef(false);
  const panStartRef = useRef<{
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const panListenersRef = useRef<{
    move: (e: MouseEvent) => void;
    up: (e: MouseEvent) => void;
  } | null>(null);

  useEffect(() => {
    isSpacePressedRef.current = isSpacePressed;
  }, [isSpacePressed]);

  // ─── Render ──────────────────────────────────────────────────────────────

  const render = useCallback(
    (overrideElements?: DrawingElement[], liveElement?: DrawingElement | null) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      const elements = (overrideElements ?? state.elements).filter(
        (el) => el.id !== editingTextId,
      );
      renderElements(ctx, elements);

      if (liveElement) {
        renderElement(ctx, liveElement);
      }

      if (state.selectedId) {
        const selected = elements.find((e) => e.id === state.selectedId);
        if (selected) {
          drawSelectionBox(ctx, selected);
        }
      }
    },
    [canvasRef, state, editingTextId],
  );

  // ─── Public render trigger ───────────────────────────────────────────────

  const triggerRender = useCallback(() => {
    render(undefined, currentElementRef.current);
  }, [render]);

  // ─── Load from server ────────────────────────────────────────────────────

  const loadElements = useCallback((elements: DrawingElement[]) => {
    dispatch({ type: 'LOAD', elements });
  }, []);

  // ─── Remote element updates ───────────────────────────────────────────────

  const applyRemoteDrawStart = useCallback((el: DrawingElement) => {
    dispatch({ type: 'UPDATE_LIVE', element: el });
  }, []);

  const applyRemoteDrawUpdate = useCallback((el: DrawingElement) => {
    dispatch({ type: 'UPDATE_LIVE', element: el });
  }, []);

  const applyRemoteDrawEnd = useCallback((el: DrawingElement) => {
    dispatch({ type: 'COMMIT', element: el });
  }, []);

  const applyRemoteErase = useCallback((ids: string[]) => {
    dispatch({ type: 'REMOVE', ids });
  }, []);

  const applyRemoteClear = useCallback(() => {
    dispatch({ type: 'CLEAR' });
  }, []);

  // ─── Undo / Redo ─────────────────────────────────────────────────────────

  const undo = useCallback(() => {
    dispatch({ type: 'UNDO' });
  }, []);

  const redo = useCallback(() => {
    dispatch({ type: 'REDO' });
  }, []);

  // ─── Clear canvas ─────────────────────────────────────────────────────────

  const clearCanvas = useCallback(() => {
    dispatch({ type: 'CLEAR' });
    callbacks.onClear?.();
  }, [callbacks]);

  // ─── Export PNG ───────────────────────────────────────────────────────────

  const exportPNG = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const link = document.createElement('a');
    link.download = `excelidraw-${Date.now()}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  }, [canvasRef]);

  // ─── Mouse Helpers ────────────────────────────────────────────────────────

  const getCanvasPoint = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>): { x: number; y: number } => {
      const canvas = canvasRef.current;
      if (!canvas) return { x: 0, y: 0 };
      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;
      return {
        x: (e.clientX - rect.left) * scaleX,
        y: (e.clientY - rect.top) * scaleY,
      };
    },
    [canvasRef],
  );

  const detachPanListeners = useCallback(() => {
    const listeners = panListenersRef.current;
    if (!listeners) return;
    window.removeEventListener('mousemove', listeners.move);
    window.removeEventListener('mouseup', listeners.up);
    panListenersRef.current = null;
  }, []);

  const updatePan = useCallback(
    (clientX: number, clientY: number) => {
      const start = panStartRef.current;
      if (!start) return;
      setViewport({
        x: start.offsetX + (clientX - start.clientX),
        y: start.offsetY + (clientY - start.clientY),
      });
    },
    [],
  );

  const endPan = useCallback(() => {
    isPanningRef.current = false;
    setIsPanning(false);
    panStartRef.current = null;
    detachPanListeners();
  }, [detachPanListeners]);

  const startPan = useCallback(
    (clientX: number, clientY: number) => {
      isPanningRef.current = true;
      setIsPanning(true);
      panStartRef.current = {
        clientX,
        clientY,
        offsetX: viewport.x,
        offsetY: viewport.y,
      };

      detachPanListeners();
      const onWindowMouseMove = (ev: MouseEvent) => {
        updatePan(ev.clientX, ev.clientY);
      };
      const onWindowMouseUp = () => {
        endPan();
      };
      panListenersRef.current = { move: onWindowMouseMove, up: onWindowMouseUp };
      window.addEventListener('mousemove', onWindowMouseMove);
      window.addEventListener('mouseup', onWindowMouseUp);
    },
    [viewport, detachPanListeners, endPan, updatePan],
  );

  useEffect(() => {
    const isTypingTarget = (target: EventTarget | null) =>
      target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement;

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code !== 'Space' || isTypingTarget(e.target)) return;
      e.preventDefault();
      setIsSpacePressed(true);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setIsSpacePressed(false);
        if (isPanningRef.current) endPan();
      }
    };
    const onBlur = () => setIsSpacePressed(false);

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    };
  }, [endPan]);

  // ─── Mouse Event Handlers ─────────────────────────────────────────────────

  const handleMouseDown = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const { tool } = props;
      const point = getCanvasPoint(e);
      const shouldPan =
        e.button === 1 ||
        tool === 'hand' ||
        (isSpacePressedRef.current && e.button === 0);

      if (shouldPan) {
        e.preventDefault();
        drawingRef.current = false;
        startPan(e.clientX, e.clientY);
        return;
      }

      if (e.button !== 0) return;
      const { strokeColor, fillColor, strokeWidth, fontSize, userId } = props;

      if (tool === 'select') {
        const hit = [...state.elements].reverse().find((el) =>
          hitTestElement(el, point.x, point.y),
        );
        if (hit) {
          drawingRef.current = true;
          startPointRef.current = point;
          dispatch({ type: 'SELECT', id: hit.id });
          selectDragRef.current = { startX: point.x, startY: point.y };
        } else {
          dispatch({ type: 'SELECT', id: null });
          drawingRef.current = false;
          startPan(e.clientX, e.clientY);
        }
        return;
      }

      drawingRef.current = true;
      startPointRef.current = point;

      if (tool === 'eraser') {
        return;
      }

      if (tool === 'text') {
        return; // handled in click
      }

      const id = uuidv4();
      let el: DrawingElement;

      if (tool === 'pencil') {
        el = {
          id, userId, type: 'pencil',
          points: [point],
          strokeColor, strokeWidth, opacity: 1,
        } satisfies PencilElement;
      } else if (tool === 'rect') {
        el = {
          id, userId, type: 'rect',
          x: point.x, y: point.y, width: 0, height: 0,
          strokeColor, fillColor, strokeWidth, opacity: 1,
        } satisfies RectElement;
      } else if (tool === 'circle') {
        el = {
          id, userId, type: 'circle',
          cx: point.x, cy: point.y, rx: 0, ry: 0,
          strokeColor, fillColor, strokeWidth, opacity: 1,
        } satisfies CircleElement;
      } else {
        el = {
          id, userId, type: 'line',
          x1: point.x, y1: point.y, x2: point.x, y2: point.y,
          strokeColor, strokeWidth, opacity: 1,
        } satisfies LineElement;
      }

      currentElementRef.current = el;
      callbacks.onDrawStart?.(el);
    },
    [getCanvasPoint, props, state.elements, callbacks, startPan],
  );

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isPanningRef.current) {
        updatePan(e.clientX, e.clientY);
        return;
      }

      const point = getCanvasPoint(e);
      callbacks.onCursorMove?.(point.x, point.y);

      if (!drawingRef.current) return;
      const { tool } = props;

      if (tool === 'select' && state.selectedId && selectDragRef.current) {
        const dx = point.x - selectDragRef.current.startX;
        const dy = point.y - selectDragRef.current.startY;
        selectDragRef.current = { startX: point.x, startY: point.y };
        dispatch({ type: 'MOVE_SELECTED', dx, dy });
        return;
      }

      if (tool === 'eraser') {
        const hit = state.elements.filter((el) =>
          hitTestElement(el, point.x, point.y),
        );
        if (hit.length > 0) {
          const ids = hit.map((el) => el.id);
          dispatch({ type: 'REMOVE', ids });
          callbacks.onErase?.(ids);
        }
        return;
      }

      const curr = currentElementRef.current;
      if (!curr || !startPointRef.current) return;

      const start = startPointRef.current;
      let updated: DrawingElement;

      if (curr.type === 'pencil') {
        updated = {
          ...curr,
          points: [...curr.points, point],
        };
      } else if (curr.type === 'rect') {
        updated = {
          ...curr,
          x: Math.min(start.x, point.x),
          y: Math.min(start.y, point.y),
          width: Math.abs(point.x - start.x),
          height: Math.abs(point.y - start.y),
        };
      } else if (curr.type === 'circle') {
        const rx = Math.abs(point.x - start.x);
        const ry = Math.abs(point.y - start.y);
        updated = { ...curr, cx: start.x, cy: start.y, rx, ry };
      } else if (curr.type === 'line') {
        updated = { ...curr, x2: point.x, y2: point.y };
      } else {
        return;
      }

      currentElementRef.current = updated;
      callbacks.onDrawUpdate?.(updated);

      // Live render with preview
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      renderElements(ctx, state.elements);
      renderElement(ctx, updated);
    },
    [getCanvasPoint, props, state.elements, state.selectedId, callbacks, canvasRef, updatePan],
  );

  const handleMouseUp = useCallback(
    (_e: React.MouseEvent<HTMLCanvasElement>) => {
      if (isPanningRef.current) {
        endPan();
        return;
      }

      if (!drawingRef.current) return;
      drawingRef.current = false;

      const { tool } = props;

      if (tool === 'select') {
        selectDragRef.current = null;
        // Commit selected element movement
        if (state.selectedId) {
          const moved = state.elements.find((e) => e.id === state.selectedId);
          if (moved) {
            dispatch({ type: 'COMMIT', element: moved });
            callbacks.onDrawEnd?.(moved);
          }
        }
        return;
      }

      if (tool === 'eraser' || tool === 'text') return;

      const curr = currentElementRef.current;
      if (!curr) return;

      dispatch({ type: 'COMMIT', element: curr });
      callbacks.onDrawEnd?.(curr);
      currentElementRef.current = null;
    },
    [props, state.elements, state.selectedId, callbacks, endPan],
  );

  const openTextEditor = useCallback(
    (point: { x: number; y: number }, existing?: TextElement) => {
      const canvas = canvasRef.current;
      if (!canvas) return;

      if (textEditorCommitRef.current) {
        textEditorCommitRef.current();
      }

      const rect = canvas.getBoundingClientRect();
      const scaleX = canvas.width / rect.width;
      const scaleY = canvas.height / rect.height;

      const {
        strokeColor,
        fontSize,
        userId,
      } = props;

      const elementId = existing?.id ?? uuidv4();
      const textColor = existing?.strokeColor ?? strokeColor;
      const textSize = existing?.fontSize ?? fontSize;
      const position = existing
        ? { x: existing.x, y: existing.y }
        : point;

      setEditingTextId(elementId);

      const textarea = document.createElement('textarea');
      textarea.value = existing?.text ?? '';
      textarea.rows = 1;
      textarea.spellcheck = false;
      textarea.setAttribute('aria-label', 'Canvas text');

      const screenLeft = rect.left + position.x / scaleX;
      const screenTop = rect.top + position.y / scaleY;
      const maxEditorWidth = Math.min(
        560,
        Math.max(120, rect.width - (screenLeft - rect.left) - 12),
      );

      textarea.style.cssText = `
        position: fixed;
        left: ${screenLeft}px;
        top: ${screenTop}px;
        max-width: ${maxEditorWidth}px;
        min-width: 1px;
        min-height: ${textSize * 1.2}px;
        padding: 0;
        margin: 0;
        border: none;
        outline: none;
        resize: none;
        overflow: hidden;
        background: transparent;
        box-shadow: none;
        font-size: ${textSize}px;
        line-height: 1.2;
        font-family: Inter, system-ui, sans-serif;
        color: ${textColor};
        caret-color: ${textColor};
        white-space: pre-wrap;
        word-wrap: break-word;
        z-index: 1000;
      `;

      const resizeEditor = () => {
        textarea.style.width = 'auto';
        textarea.style.height = 'auto';
        const contentWidth = Math.min(
          maxEditorWidth,
          Math.max(textSize * 2, textarea.scrollWidth + 2),
        );
        textarea.style.width = `${contentWidth}px`;
        textarea.style.height = `${textarea.scrollHeight}px`;
      };

      document.body.appendChild(textarea);
      textInputRef.current = textarea;
      resizeEditor();
      textarea.focus();
      if (existing) {
        textarea.setSelectionRange(textarea.value.length, textarea.value.length);
      }

      let committed = false;

      const removeEditor = () => {
        textarea.removeEventListener('blur', commit);
        textarea.removeEventListener('input', resizeEditor);
        if (textarea.parentNode) textarea.remove();
        textInputRef.current = null;
        textEditorCommitRef.current = null;
        setEditingTextId(null);
      };

      const commit = () => {
        if (committed) return;
        committed = true;

        const text = textarea.value.replace(/\r\n/g, '\n');
        const trimmed = text.trim();

        if (trimmed) {
          const el: TextElement = {
            id: elementId,
            userId: existing?.userId ?? userId,
            type: 'text',
            x: position.x,
            y: position.y,
            text,
            strokeColor: textColor,
            strokeWidth: 1,
            opacity: 1,
            fontSize: textSize,
          };
          dispatch({ type: 'COMMIT', element: el });
          callbacks.onDrawEnd?.(el);
        } else if (existing) {
          dispatch({ type: 'REMOVE', ids: [elementId] });
          callbacks.onErase?.([elementId]);
        }

        removeEditor();
      };

      textEditorCommitRef.current = commit;
      textarea.addEventListener('input', resizeEditor);
      textarea.addEventListener('blur', commit);
      textarea.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          committed = true;
          removeEditor();
          return;
        }
        if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) {
          ev.preventDefault();
          commit();
        }
      });
    },
    [canvasRef, props, callbacks],
  );

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      if (props.tool !== 'text') return;

      const point = getCanvasPoint(e);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d') ?? undefined;
      const existing = findTextElementAtPoint(state.elements, point.x, point.y, ctx);

      openTextEditor(point, existing);
    },
    [props.tool, getCanvasPoint, canvasRef, state.elements, openTextEditor],
  );

  const handleDoubleClick = useCallback(
    (e: React.MouseEvent<HTMLCanvasElement>) => {
      const point = getCanvasPoint(e);
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d') ?? undefined;
      const existing = findTextElementAtPoint(state.elements, point.x, point.y, ctx);
      if (!existing) return;

      openTextEditor(point, existing);
    },
    [getCanvasPoint, canvasRef, state.elements, openTextEditor],
  );

  return {
    state,
    viewport,
    isPanning,
    isSpacePressed,
    render,
    triggerRender,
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
  };
}

// ─── Selection Box Renderer ───────────────────────────────────────────────────

function drawSelectionBox(
  ctx: CanvasRenderingContext2D,
  el: DrawingElement,
): void {
  let x: number, y: number, w: number, h: number;
  const pad = 6;

  if (el.type === 'pencil') {
    const xs = el.points.map((p) => p.x);
    const ys = el.points.map((p) => p.y);
    x = Math.min(...xs) - pad;
    y = Math.min(...ys) - pad;
    w = Math.max(...xs) - x + pad * 2 - pad;
    h = Math.max(...ys) - y + pad * 2 - pad;
  } else if (el.type === 'rect') {
    x = el.x - pad; y = el.y - pad;
    w = el.width + pad * 2; h = el.height + pad * 2;
  } else if (el.type === 'circle') {
    x = el.cx - el.rx - pad; y = el.cy - el.ry - pad;
    w = el.rx * 2 + pad * 2; h = el.ry * 2 + pad * 2;
  } else if (el.type === 'line') {
    x = Math.min(el.x1, el.x2) - pad; y = Math.min(el.y1, el.y2) - pad;
    w = Math.abs(el.x2 - el.x1) + pad * 2; h = Math.abs(el.y2 - el.y1) + pad * 2;
  } else if (el.type === 'text') {
    const { width, height } = measureTextElement(ctx, el);
    x = el.x - pad; y = el.y - pad;
    w = width + pad * 2; h = height + pad * 2;
  } else {
    return;
  }

  ctx.save();
  ctx.setLineDash([5, 3]);
  ctx.strokeStyle = '#6d28d9';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(x, y, w, h);
  ctx.restore();
}
