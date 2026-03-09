// ---------------------------------------------------------------------------
// DrawingStyle — interface for visual styling of floor-plan rendering
// ---------------------------------------------------------------------------

import type { FurnitureItem } from '../model/FurnitureItem';
import type { FurnitureType } from '../model/FurnitureType';

export interface DrawingStyle {
  // Colors
  background: string;
  wall: string;
  wallFill: string;
  furnitureFill: string;
  furnitureStroke: string;
  furnitureLabel: string;
  grid: string;
  gridMajor: string;
  selection: string;
  selectionGlow: string;
  preview: string;
  openingClear: string;

  // Line properties
  wallLineCap: CanvasLineCap;

  // Grid type
  gridType: 'dots' | 'lines';

  // Custom furniture drawing — returns true if handled, false to fall back
  drawFurniture?(
    ctx: CanvasRenderingContext2D,
    item: FurnitureItem,
    type: FurnitureType | undefined,
    halfW: number,
    halfH: number,
  ): boolean;
}

// ---- Blueprint style -------------------------------------------------------

export const BlueprintStyle: DrawingStyle = {
  background: '#1E6EB6',
  wall: '#FFFFFF',
  wallFill: '#FFFFFF',
  furnitureFill: 'transparent',
  furnitureStroke: '#FFFFFF',
  furnitureLabel: 'rgba(255,255,255,0.8)',
  grid: 'rgba(255,255,255,0.08)',
  gridMajor: 'rgba(255,255,255,0.18)',
  selection: '#FFD700',
  selectionGlow: 'rgba(255,215,0,0.3)',
  preview: 'rgba(255,255,255,0.4)',
  openingClear: '#1E6EB6',

  wallLineCap: 'butt',
  gridType: 'lines',

  drawFurniture(
    ctx: CanvasRenderingContext2D,
    item: FurnitureItem,
    _type: FurnitureType | undefined,
    halfW: number,
    halfH: number,
  ): boolean {
    const fd = item.toData();
    const typeId = fd.typeId.toLowerCase();

    // Dispatch to silhouette drawing by typeId
    switch (typeId) {
      case 'sofa':
        drawSofa(ctx, halfW, halfH);
        return true;
      case 'table':
        drawTable(ctx, halfW, halfH);
        return true;
      case 'bed':
        drawBed(ctx, halfW, halfH);
        return true;
      case 'chair':
        drawChair(ctx, halfW, halfH);
        return true;
      case 'bathtub':
        drawBathtub(ctx, halfW, halfH);
        return true;
      case 'toilet':
        drawToilet(ctx, halfW, halfH);
        return true;
      case 'sink':
        drawSink(ctx, halfW, halfH);
        return true;
      case 'wardrobe':
      case 'closet':
        drawWardrobe(ctx, halfW, halfH);
        return true;
      case 'bookshelf':
        drawBookshelf(ctx, halfW, halfH);
        return true;
      case 'cabinet':
        drawCabinet(ctx, halfW, halfH);
        return true;
      case 'dresser':
        drawDresser(ctx, halfW, halfH);
        return true;
      case 'sideboard':
        drawSideboard(ctx, halfW, halfH);
        return true;
      case 'shelf-unit':
        drawShelfUnit(ctx, halfW, halfH);
        return true;
      case 'chest':
        drawChest(ctx, halfW, halfH);
        return true;
      case 'utility-rack':
        drawUtilityRack(ctx, halfW, halfH);
        return true;
      default:
        return false;
    }
  },
};

// ---- Furniture silhouette drawing functions --------------------------------
// All functions draw centered at (0,0) with given half-width/height.
// Stroke color and line width are set by the caller (Renderer).

function drawSofa(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Thick back edge (top)
  const backDepth = hh * 0.25;
  ctx.fillRect(-hw, -hh, hw * 2, backDepth);
  // Armrests
  const armWidth = hw * 0.12;
  ctx.fillRect(-hw, -hh, armWidth, hh * 2);
  ctx.fillRect(hw - armWidth, -hh, armWidth, hh * 2);
  // Cushion dividers (2 vertical lines)
  const seatLeft = -hw + armWidth;
  const seatWidth = (hw - armWidth) * 2;
  for (let i = 1; i <= 2; i++) {
    const x = seatLeft + (seatWidth / 3) * i;
    ctx.beginPath();
    ctx.moveTo(x, -hh + backDepth);
    ctx.lineTo(x, hh);
    ctx.stroke();
  }
}

function drawTable(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Simple rectangle outline
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
}

function drawBed(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Headboard (thick top edge)
  const headboardDepth = hh * 0.12;
  ctx.fillRect(-hw, -hh, hw * 2, headboardDepth);
  // Pillow rectangles
  const pillowTop = -hh + headboardDepth + hh * 0.05;
  const pillowHeight = hh * 0.25;
  const gap = hw * 0.08;
  // Two pillows side by side
  ctx.strokeRect(-hw + gap, pillowTop, hw - gap * 1.5, pillowHeight);
  ctx.strokeRect(gap * 0.5, pillowTop, hw - gap * 1.5, pillowHeight);
}

function drawChair(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Thick back edge (top)
  const backDepth = hh * 0.25;
  ctx.fillRect(-hw, -hh, hw * 2, backDepth);
}

function drawBathtub(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  const r = Math.min(hw, hh) * 0.3;
  // Outer rounded rect
  drawRoundedRect(ctx, -hw, -hh, hw * 2, hh * 2, r);
  ctx.stroke();
  // Inner offset rounded rect
  const inset = Math.min(hw, hh) * 0.15;
  drawRoundedRect(ctx, -hw + inset, -hh + inset, (hw - inset) * 2, (hh - inset) * 2, r * 0.6);
  ctx.stroke();
}

function drawToilet(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Tank (small rectangle at top)
  const tankHeight = hh * 0.35;
  ctx.strokeRect(-hw * 0.7, -hh, hw * 1.4, tankHeight);
  // Bowl (ellipse)
  ctx.beginPath();
  ctx.ellipse(0, hh * 0.15, hw * 0.8, hh * 0.6, 0, 0, Math.PI * 2);
  ctx.stroke();
}

function drawSink(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Inner basin (smaller rect or circle)
  const basinR = Math.min(hw, hh) * 0.5;
  ctx.beginPath();
  ctx.arc(0, 0, basinR, 0, Math.PI * 2);
  ctx.stroke();
  // Drain dot
  ctx.beginPath();
  ctx.arc(0, 0, basinR * 0.12, 0, Math.PI * 2);
  ctx.fill();
}

// ---- Storage furniture silhouettes -----------------------------------------

function drawWardrobe(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Vertical center split (double doors)
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.lineTo(0, hh);
  ctx.stroke();
  // Handle circles on each door
  const handleR = Math.min(hw, hh) * 0.06;
  const handleOffset = hw * 0.15;
  ctx.beginPath();
  ctx.arc(-handleOffset, 0, handleR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(handleOffset, 0, handleR, 0, Math.PI * 2);
  ctx.stroke();
}

function drawBookshelf(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // 4 horizontal shelf lines
  const shelves = 4;
  for (let i = 1; i <= shelves; i++) {
    const y = -hh + ((hh * 2) / (shelves + 1)) * i;
    ctx.beginPath();
    ctx.moveTo(-hw, y);
    ctx.lineTo(hw, y);
    ctx.stroke();
  }
}

function drawCabinet(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Double door lines (vertical split)
  ctx.beginPath();
  ctx.moveTo(0, -hh);
  ctx.lineTo(0, hh);
  ctx.stroke();
  // Handle dots
  const handleR = Math.min(hw, hh) * 0.06;
  ctx.beginPath();
  ctx.arc(-hw * 0.2, 0, handleR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(hw * 0.2, 0, handleR, 0, Math.PI * 2);
  ctx.fill();
}

function drawDresser(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // 4 horizontal drawer lines
  const drawers = 4;
  for (let i = 1; i <= drawers; i++) {
    const y = -hh + ((hh * 2) / (drawers + 1)) * i;
    ctx.beginPath();
    ctx.moveTo(-hw, y);
    ctx.lineTo(hw, y);
    ctx.stroke();
  }
  // Handle dots centered in each drawer section
  const handleR = Math.min(hw, hh) * 0.04;
  for (let i = 0; i <= drawers; i++) {
    const sectionTop = -hh + ((hh * 2) / (drawers + 1)) * i;
    const sectionBottom = -hh + ((hh * 2) / (drawers + 1)) * (i + 1);
    const cy = (sectionTop + sectionBottom) / 2;
    ctx.beginPath();
    ctx.arc(0, cy, handleR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawSideboard(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // 2 vertical section dividers (3 sections)
  for (let i = 1; i <= 2; i++) {
    const x = -hw + ((hw * 2) / 3) * i;
    ctx.beginPath();
    ctx.moveTo(x, -hh);
    ctx.lineTo(x, hh);
    ctx.stroke();
  }
  // Handle dot in each section
  const handleR = Math.min(hw, hh) * 0.06;
  for (let i = 0; i < 3; i++) {
    const cx = -hw + ((hw * 2) / 3) * i + (hw * 2) / 3 / 2;
    ctx.beginPath();
    ctx.arc(cx, 0, handleR, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawShelfUnit(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle — thinner stroke on front (bottom) edge
  // Draw three sides at normal weight
  ctx.beginPath();
  ctx.moveTo(-hw, hh);
  ctx.lineTo(-hw, -hh);
  ctx.lineTo(hw, -hh);
  ctx.lineTo(hw, hh);
  ctx.stroke();
  // Front edge thinner
  ctx.save();
  ctx.lineWidth = ctx.lineWidth * 0.5;
  ctx.beginPath();
  ctx.moveTo(-hw, hh);
  ctx.lineTo(hw, hh);
  ctx.stroke();
  ctx.restore();
  // 3 horizontal shelf lines
  for (let i = 1; i <= 3; i++) {
    const y = -hh + ((hh * 2) / 4) * i;
    ctx.beginPath();
    ctx.moveTo(-hw, y);
    ctx.lineTo(hw, y);
    ctx.stroke();
  }
}

function drawChest(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Lid line near top
  const lidY = -hh + hh * 0.3;
  ctx.beginPath();
  ctx.moveTo(-hw, lidY);
  ctx.lineTo(hw, lidY);
  ctx.stroke();
  // Two handle marks on the lid
  const handleLen = hw * 0.2;
  const handleY = (-hh + lidY) / 2;
  ctx.beginPath();
  ctx.moveTo(-handleLen, handleY);
  ctx.lineTo(handleLen, handleY);
  ctx.stroke();
}

function drawUtilityRack(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Double-line vertical side posts
  const postWidth = hw * 0.1;
  // Left post
  ctx.strokeRect(-hw, -hh, postWidth, hh * 2);
  // Right post
  ctx.strokeRect(hw - postWidth, -hh, postWidth, hh * 2);
  // 5 horizontal shelf lines (between posts)
  const shelves = 5;
  for (let i = 0; i <= shelves; i++) {
    const y = -hh + ((hh * 2) / shelves) * i;
    ctx.beginPath();
    ctx.moveTo(-hw, y);
    ctx.lineTo(hw, y);
    ctx.stroke();
  }
}

// ---- Helpers ---------------------------------------------------------------

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.lineTo(x + w - r, y);
  ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r);
  ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h);
  ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r);
  ctx.arcTo(x, y, x + r, y, r);
  ctx.closePath();
}
