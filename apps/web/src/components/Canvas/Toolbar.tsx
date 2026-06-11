'use client';

import React from 'react';
import type { Tool } from '@excelidraw/types';

interface ToolbarProps {
  tool: Tool;
  onToolChange: (tool: Tool) => void;
  strokeColor: string;
  onStrokeColorChange: (color: string) => void;
  fillColor: string;
  onFillColorChange: (color: string) => void;
  strokeWidth: number;
  onStrokeWidthChange: (w: number) => void;
  fontSize: number;
  onFontSizeChange: (s: number) => void;
  onUndo: () => void;
  onRedo: () => void;
  onClear: () => void;
  onExport: () => void;
  canUndo: boolean;
  canRedo: boolean;
}

type ToolDef = {
  id: Tool;
  label: string;
  icon: React.ReactNode;
};

const TOOLS: ToolDef[] = [
  {
    id: 'select',
    label: 'Select (V)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M15 15l-2 5L9 9l11 4-5 2zm0 0l5 5" />
      </svg>
    ),
  },
  {
    id: 'hand',
    label: 'Hand (H)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M18 11V6a2 2 0 1 0-4 0"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M14 10V4a2 2 0 1 0-4 0v2"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M10 10.5V6a2 2 0 1 0-4 0v8"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2a8 8 0 0 1-8-8V11"
        />
      </svg>
    ),
  },
  {
    id: 'pencil',
    label: 'Pencil (P)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
      </svg>
    ),
  },
  {
    id: 'rect',
    label: 'Rectangle (R)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <rect x="3" y="5" width="18" height="14" rx="2" strokeWidth={2} />
      </svg>
    ),
  },
  {
    id: 'circle',
    label: 'Circle (C)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <circle cx="12" cy="12" r="9" strokeWidth={2} />
      </svg>
    ),
  },
  {
    id: 'line',
    label: 'Line (L)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <line x1="5" y1="19" x2="19" y2="5" strokeWidth={2} strokeLinecap="round" />
      </svg>
    ),
  },
  {
    id: 'text',
    label: 'Text (T)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
          d="M4 6h16M4 12h8m-8 6h16" />
      </svg>
    ),
  },
  {
    id: 'eraser',
    label: 'Eraser (E)',
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M15 4l4 4-10 10-4-4 10-10z"
        />
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M6 14l4 4"
        />
      </svg>
    ),
  },
];

const COLORS = [
  '#1e1e2e', '#ef4444', '#f97316', '#eab308',
  '#22c55e', '#3b82f6', '#8b5cf6', '#ec4899',
  '#ffffff',
];

const STROKE_WIDTHS = [1, 2, 4, 6, 10];

export const Toolbar: React.FC<ToolbarProps> = ({
  tool,
  onToolChange,
  strokeColor,
  onStrokeColorChange,
  fillColor,
  onFillColorChange,
  strokeWidth,
  onStrokeWidthChange,
  fontSize,
  onFontSizeChange,
  onUndo,
  onRedo,
  onClear,
  onExport,
  canUndo,
  canRedo,
}) => {
  return (
    <div className="flex items-center gap-1 px-3 py-2 bg-white border-b border-gray-200 shadow-sm overflow-x-auto">
      {/* Drawing Tools */}
      <div className="flex items-center gap-0.5 border-r border-gray-200 pr-3 mr-1">
        {TOOLS.map((t) => (
          <button
            key={t.id}
            title={t.label}
            onClick={() => onToolChange(t.id)}
            className={[
              'p-2 rounded-lg transition-colors duration-100',
              tool === t.id
                ? 'bg-violet-100 text-violet-700'
                : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800',
            ].join(' ')}
          >
            {t.icon}
          </button>
        ))}
      </div>

      {/* Stroke Color */}
      <div className="flex items-center gap-1 border-r border-gray-200 pr-3 mr-1">
        <span className="text-xs text-gray-400 mr-1 hidden sm:inline">Stroke</span>
        {COLORS.map((c) => (
          <button
            key={c}
            title={c}
            onClick={() => onStrokeColorChange(c)}
            className={[
              'w-5 h-5 rounded-full border-2 flex-shrink-0 transition-transform',
              strokeColor === c
                ? 'border-violet-600 scale-125'
                : 'border-gray-200 hover:scale-110',
            ].join(' ')}
            style={{ backgroundColor: c }}
          />
        ))}
        <input
          type="color"
          value={strokeColor}
          onChange={(e) => onStrokeColorChange(e.target.value)}
          className="w-5 h-5 rounded cursor-pointer border border-gray-200"
          title="Custom stroke color"
        />
      </div>

      {/* Fill Color */}
      <div className="flex items-center gap-1 border-r border-gray-200 pr-3 mr-1">
        <span className="text-xs text-gray-400 mr-1 hidden sm:inline">Fill</span>
        <button
          title="No fill"
          onClick={() => onFillColorChange('transparent')}
          className={[
            'w-5 h-5 rounded-full border-2 flex-shrink-0 bg-white relative',
            fillColor === 'transparent'
              ? 'border-violet-600 scale-125'
              : 'border-gray-200 hover:scale-110',
          ].join(' ')}
        >
          <span className="absolute inset-0 flex items-center justify-center text-red-400 text-xs font-bold">
            ×
          </span>
        </button>
        {COLORS.slice(0, -1).map((c) => (
          <button
            key={c}
            title={c}
            onClick={() => onFillColorChange(c)}
            className={[
              'w-5 h-5 rounded-full border-2 flex-shrink-0 transition-transform',
              fillColor === c
                ? 'border-violet-600 scale-125'
                : 'border-gray-200 hover:scale-110',
            ].join(' ')}
            style={{ backgroundColor: c }}
          />
        ))}
        <input
          type="color"
          value={fillColor === 'transparent' ? '#ffffff' : fillColor}
          onChange={(e) => onFillColorChange(e.target.value)}
          className="w-5 h-5 rounded cursor-pointer border border-gray-200"
          title="Custom fill color"
        />
      </div>

      {/* Stroke Width */}
      <div className="flex items-center gap-1 border-r border-gray-200 pr-3 mr-1">
        <span className="text-xs text-gray-400 hidden sm:inline">Width</span>
        {STROKE_WIDTHS.map((w) => (
          <button
            key={w}
            title={`${w}px`}
            onClick={() => onStrokeWidthChange(w)}
            className={[
              'w-7 h-7 rounded flex items-center justify-center transition-colors',
              strokeWidth === w
                ? 'bg-violet-100 text-violet-700'
                : 'text-gray-500 hover:bg-gray-100',
            ].join(' ')}
          >
            <div
              className="bg-current rounded-full"
              style={{ width: `${Math.min(w * 2, 20)}px`, height: `${Math.min(w, 6)}px` }}
            />
          </button>
        ))}
      </div>

      {/* Font Size (text tool) */}
      {tool === 'text' && (
        <div className="flex items-center gap-1 border-r border-gray-200 pr-3 mr-1">
          <span className="text-xs text-gray-400">Size</span>
          <select
            value={fontSize}
            onChange={(e) => onFontSizeChange(Number(e.target.value))}
            className="text-sm border border-gray-200 rounded px-1 py-0.5 bg-white"
          >
            {[12, 16, 20, 24, 32, 48].map((s) => (
              <option key={s} value={s}>{s}px</option>
            ))}
          </select>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center gap-0.5 ml-auto">
        <ActionButton
          title="Undo (Ctrl+Z)"
          disabled={!canUndo}
          onClick={onUndo}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M3 10h10a8 8 0 018 8v2M3 10l6 6m-6-6l6-6" />
            </svg>
          }
        />
        <ActionButton
          title="Redo (Ctrl+Y)"
          disabled={!canRedo}
          onClick={onRedo}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M21 10H11a8 8 0 00-8 8v2M21 10l-6 6m6-6l-6-6" />
            </svg>
          }
        />
        <ActionButton
          title="Clear canvas"
          onClick={onClear}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          }
        />
        <ActionButton
          title="Export as PNG"
          onClick={onExport}
          icon={
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" className="w-5 h-5">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
          }
        />
      </div>
    </div>
  );
};

const ActionButton: React.FC<{
  title: string;
  onClick: () => void;
  disabled?: boolean;
  icon: React.ReactNode;
}> = ({ title, onClick, disabled = false, icon }) => (
  <button
    title={title}
    onClick={onClick}
    disabled={disabled}
    className={[
      'p-2 rounded-lg transition-colors duration-100',
      disabled
        ? 'text-gray-300 cursor-not-allowed'
        : 'text-gray-500 hover:bg-gray-100 hover:text-gray-800',
    ].join(' ')}
  >
    {icon}
  </button>
);
