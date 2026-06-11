import type {
  DrawingElement,
  PencilElement,
  RectElement,
  CircleElement,
  LineElement,
  TextElement,
  Point,
} from '@excelidraw/types';

// ─── Render All Elements ──────────────────────────────────────────────────────

export function renderElements(
  ctx: CanvasRenderingContext2D,
  elements: DrawingElement[],
): void {
  for (const el of elements) {
    renderElement(ctx, el);
  }
}

export function renderElement(
  ctx: CanvasRenderingContext2D,
  el: DrawingElement,
): void {
  ctx.save();
  ctx.globalAlpha = el.opacity;
  ctx.strokeStyle = el.strokeColor;
  ctx.lineWidth = el.strokeWidth;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  switch (el.type) {
    case 'pencil':
      renderPencil(ctx, el);
      break;
    case 'rect':
      renderRect(ctx, el);
      break;
    case 'circle':
      renderCircle(ctx, el);
      break;
    case 'line':
      renderLine(ctx, el);
      break;
    case 'text':
      renderText(ctx, el);
      break;
  }

  ctx.restore();
}

// ─── Tool Renderers ───────────────────────────────────────────────────────────

function renderPencil(ctx: CanvasRenderingContext2D, el: PencilElement): void {
  if (el.points.length < 2) {
    if (el.points.length === 1) {
      const p = el.points[0]!;
      ctx.beginPath();
      ctx.arc(p.x, p.y, el.strokeWidth / 2, 0, Math.PI * 2);
      ctx.fillStyle = el.strokeColor;
      ctx.fill();
    }
    return;
  }

  ctx.beginPath();
  ctx.moveTo(el.points[0]!.x, el.points[0]!.y);

  for (let i = 1; i < el.points.length - 1; i++) {
    const curr = el.points[i]!;
    const next = el.points[i + 1]!;
    const midX = (curr.x + next.x) / 2;
    const midY = (curr.y + next.y) / 2;
    ctx.quadraticCurveTo(curr.x, curr.y, midX, midY);
  }

  const last = el.points[el.points.length - 1]!;
  ctx.lineTo(last.x, last.y);
  ctx.stroke();
}

function renderRect(ctx: CanvasRenderingContext2D, el: RectElement): void {
  if (el.fillColor && el.fillColor !== 'transparent') {
    ctx.fillStyle = el.fillColor;
    ctx.fillRect(el.x, el.y, el.width, el.height);
  }
  ctx.strokeRect(el.x, el.y, el.width, el.height);
}

function renderCircle(ctx: CanvasRenderingContext2D, el: CircleElement): void {
  ctx.beginPath();
  ctx.ellipse(el.cx, el.cy, Math.abs(el.rx), Math.abs(el.ry), 0, 0, Math.PI * 2);
  if (el.fillColor && el.fillColor !== 'transparent') {
    ctx.fillStyle = el.fillColor;
    ctx.fill();
  }
  ctx.stroke();
}

function renderLine(ctx: CanvasRenderingContext2D, el: LineElement): void {
  ctx.beginPath();
  ctx.moveTo(el.x1, el.y1);
  ctx.lineTo(el.x2, el.y2);
  ctx.stroke();
}

function renderText(ctx: CanvasRenderingContext2D, el: TextElement): void {
  ctx.font = `${el.fontSize}px Inter, system-ui, sans-serif`;
  ctx.fillStyle = el.strokeColor;
  ctx.textBaseline = 'top';
  const lines = el.text.split('\n');
  lines.forEach((line, i) => {
    ctx.fillText(line, el.x, el.y + i * (el.fontSize * 1.2));
  });
}

// ─── Hit Testing (for eraser & select) ───────────────────────────────────────

export function hitTestElement(
  el: DrawingElement,
  x: number,
  y: number,
  tolerance = 8,
): boolean {
  switch (el.type) {
    case 'pencil':
      return hitTestPencil(el, x, y, tolerance);
    case 'rect':
      return hitTestRect(el, x, y, tolerance);
    case 'circle':
      return hitTestCircle(el, x, y, tolerance);
    case 'line':
      return hitTestLine(el, x, y, tolerance);
    case 'text':
      return hitTestText(el, x, y);
  }
}

function hitTestPencil(el: PencilElement, x: number, y: number, tolerance: number): boolean {
  for (let i = 0; i < el.points.length - 1; i++) {
    const a = el.points[i]!;
    const b = el.points[i + 1]!;
    if (distToSegment(x, y, a.x, a.y, b.x, b.y) <= tolerance) return true;
  }
  return false;
}

function hitTestRect(el: RectElement, x: number, y: number, tolerance: number): boolean {
  const minX = Math.min(el.x, el.x + el.width) - tolerance;
  const maxX = Math.max(el.x, el.x + el.width) + tolerance;
  const minY = Math.min(el.y, el.y + el.height) - tolerance;
  const maxY = Math.max(el.y, el.y + el.height) + tolerance;
  return x >= minX && x <= maxX && y >= minY && y <= maxY;
}

function hitTestCircle(el: CircleElement, x: number, y: number, tolerance: number): boolean {
  const dx = (x - el.cx) / (el.rx + tolerance);
  const dy = (y - el.cy) / (el.ry + tolerance);
  return dx * dx + dy * dy <= 1;
}

function hitTestLine(el: LineElement, x: number, y: number, tolerance: number): boolean {
  return distToSegment(x, y, el.x1, el.y1, el.x2, el.y2) <= tolerance;
}

export function measureTextElement(
  ctx: CanvasRenderingContext2D,
  el: TextElement,
): { width: number; height: number } {
  ctx.font = `${el.fontSize}px Inter, system-ui, sans-serif`;
  const lines = el.text.split('\n');
  let maxWidth = 0;
  for (const line of lines) {
    maxWidth = Math.max(maxWidth, ctx.measureText(line || ' ').width);
  }
  return {
    width: maxWidth,
    height: lines.length * el.fontSize * 1.2,
  };
}

function hitTestText(el: TextElement, x: number, y: number): boolean {
  const lines = el.text.split('\n');
  const h = lines.length * el.fontSize * 1.2;
  const w = Math.max(
    el.fontSize * 4,
    el.fontSize * (Math.max(...lines.map((l) => l.length), 1) * 0.55),
  );
  return x >= el.x && x <= el.x + w && y >= el.y && y <= el.y + h;
}

export function findTextElementAtPoint(
  elements: DrawingElement[],
  x: number,
  y: number,
  ctx?: CanvasRenderingContext2D,
): TextElement | undefined {
  for (let i = elements.length - 1; i >= 0; i--) {
    const el = elements[i];
    if (el?.type !== 'text') continue;
    if (ctx) {
      const { width, height } = measureTextElement(ctx, el);
      if (x >= el.x && x <= el.x + width && y >= el.y && y <= el.y + height) {
        return el;
      }
    } else if (hitTestElement(el, x, y)) {
      return el;
    }
  }
  return undefined;
}

function distToSegment(
  px: number, py: number,
  ax: number, ay: number,
  bx: number, by: number,
): number {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  if (lenSq === 0) return Math.hypot(px - ax, py - ay);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / lenSq));
  return Math.hypot(px - (ax + t * dx), py - (ay + t * dy));
}

// ─── Bounding Box ──────────────────────────────────────────────────────────────

export type BBox = { x: number; y: number; width: number; height: number };

export function getElementBBox(el: DrawingElement): BBox {
  switch (el.type) {
    case 'pencil': {
      const xs = el.points.map((p) => p.x);
      const ys = el.points.map((p) => p.y);
      const minX = Math.min(...xs);
      const minY = Math.min(...ys);
      const maxX = Math.max(...xs);
      const maxY = Math.max(...ys);
      return { x: minX, y: minY, width: maxX - minX, height: maxY - minY };
    }
    case 'rect':
      return {
        x: Math.min(el.x, el.x + el.width),
        y: Math.min(el.y, el.y + el.height),
        width: Math.abs(el.width),
        height: Math.abs(el.height),
      };
    case 'circle':
      return {
        x: el.cx - el.rx,
        y: el.cy - el.ry,
        width: el.rx * 2,
        height: el.ry * 2,
      };
    case 'line':
      return {
        x: Math.min(el.x1, el.x2),
        y: Math.min(el.y1, el.y2),
        width: Math.abs(el.x2 - el.x1),
        height: Math.abs(el.y2 - el.y1),
      };
    case 'text':
      return { x: el.x, y: el.y, width: 200, height: el.fontSize * 1.4 };
  }
}

// ─── Move Helper ──────────────────────────────────────────────────────────────

export function moveElement(
  el: DrawingElement,
  dx: number,
  dy: number,
): DrawingElement {
  switch (el.type) {
    case 'pencil':
      return {
        ...el,
        points: el.points.map((p: Point) => ({ x: p.x + dx, y: p.y + dy })),
      };
    case 'rect':
      return { ...el, x: el.x + dx, y: el.y + dy };
    case 'circle':
      return { ...el, cx: el.cx + dx, cy: el.cy + dy };
    case 'line':
      return {
        ...el,
        x1: el.x1 + dx,
        y1: el.y1 + dy,
        x2: el.x2 + dx,
        y2: el.y2 + dy,
      };
    case 'text':
      return { ...el, x: el.x + dx, y: el.y + dy };
  }
}
