// ---------------------------------------------------------------------------
// Renderer — layered drawing for all floor-plan element types
// ---------------------------------------------------------------------------

import type { Camera } from './Camera';
import type { FloorPlan } from '../model/FloorPlan';
import type { Wall } from '../model/Wall';
import type { Opening } from '../model/Opening';
import type { FurnitureItem } from '../model/FurnitureItem';
import type { FurnitureType } from '../model/FurnitureType';
import type { FurnitureTypeConfig } from '../api/types';

// ---- Theme constants -------------------------------------------------------

const THEME = {
  background: '#FFFFFF',
  wall: '#1A1A1A',
  furnitureFill: '#E8E8E8',
  furnitureStroke: '#666666',
  furnitureLabel: '#333333',
  grid: '#DDDDDD',
  selection: '#2196F3',
  selectionGlow: 'rgba(33, 150, 243, 0.3)',
  preview: 'rgba(100, 100, 100, 0.5)',
};

// ---- Public types ----------------------------------------------------------

export interface ToolPreview {
  type: 'line' | 'shape' | 'opening';
  data: unknown;
}

export interface RenderState {
  showGrid: boolean;
  selectedId: string | null;
  selectedType: 'wall' | 'furniture' | 'opening' | null;
  hoveredId: string | null;
  toolPreview: ToolPreview | null;
  mode: 'edit' | 'view';
  gridSize: number;
}

// ---- Renderer class --------------------------------------------------------

export class Renderer {
  /**
   * Main render entry point.
   *
   * Draws all layers in order: grid, walls, openings, furniture,
   * selection, hover, and tool preview.
   */
  render(
    ctx: CanvasRenderingContext2D,
    plan: FloorPlan,
    camera: Camera,
    state: RenderState,
    typeRegistry: Map<string, FurnitureType>,
  ): void {
    const canvasWidth = ctx.canvas.width;
    const canvasHeight = ctx.canvas.height;

    // Account for device pixel ratio
    const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;

    // Clear background
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = THEME.background;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
    ctx.restore();

    // Apply combined DPR + camera transform for world-space drawing
    ctx.save();
    ctx.setTransform(
      camera.zoom * dpr, 0,
      0, camera.zoom * dpr,
      camera.offsetX * dpr, camera.offsetY * dpr,
    );

    // 1. Grid
    if (state.showGrid) {
      this.drawGrid(ctx, camera, state.gridSize);
    }

    // 2. Walls
    const walls = plan.getWalls();
    this.drawWalls(ctx, walls);

    // 3. Openings
    const openings = plan.getOpenings();
    this.drawOpenings(ctx, openings, walls);

    // 4. Furniture
    const furniture = plan.getFurniture();
    this.drawFurniture(ctx, furniture, typeRegistry);

    // 5. Selection
    if (state.selectedId !== null) {
      if (state.selectedType === 'furniture') {
        const selectedItem = furniture.find(
          (f) => f.toData().id === state.selectedId,
        );
        if (selectedItem) {
          this.drawSelection(ctx, selectedItem, state.mode, typeRegistry);
        }
      } else if (state.selectedType === 'wall') {
        const selectedWall = walls.find(
          (w) => w.toData().id === state.selectedId,
        );
        if (selectedWall) {
          this.drawWallSelection(ctx, selectedWall);
        }
      } else if (state.selectedType === 'opening') {
        const selectedOpening = openings.find(
          (o) => o.toData().id === state.selectedId,
        );
        if (selectedOpening) {
          const parentWall = walls.find(
            (w) => w.toData().id === selectedOpening.toData().wallId,
          );
          if (parentWall) {
            this.drawOpeningSelection(ctx, selectedOpening, parentWall);
          }
        }
      }
    }

    // 6. Hover
    if (state.hoveredId !== null && state.hoveredId !== state.selectedId) {
      const hoveredItem = furniture.find(
        (f) => f.toData().id === state.hoveredId,
      );
      if (hoveredItem) {
        this.drawHover(ctx, hoveredItem, typeRegistry);
      }
    }

    // 7. Tool preview
    if (state.toolPreview !== null) {
      this.drawToolPreview(ctx, state.toolPreview);
    }

    // Restore DPR transform
    ctx.restore();
  }

  // ---- Private drawing methods ---------------------------------------------

  /**
   * Draw dots at grid intervals within the visible viewport.
   */
  private drawGrid(
    ctx: CanvasRenderingContext2D,
    camera: Camera,
    gridSize: number,
  ): void {
    // Determine visible bounds in world space (use CSS pixel dimensions)
    const dpr = (typeof window !== 'undefined' ? window.devicePixelRatio : 1) || 1;
    const topLeft = camera.screenToWorld({ x: 0, y: 0 });
    const bottomRight = camera.screenToWorld({
      x: ctx.canvas.width / dpr,
      y: ctx.canvas.height / dpr,
    });

    const startX = Math.floor(topLeft.x / gridSize) * gridSize;
    const startY = Math.floor(topLeft.y / gridSize) * gridSize;
    const endX = Math.ceil(bottomRight.x / gridSize) * gridSize;
    const endY = Math.ceil(bottomRight.y / gridSize) * gridSize;

    ctx.fillStyle = THEME.grid;

    for (let x = startX; x <= endX; x += gridSize) {
      for (let y = startY; y <= endY; y += gridSize) {
        ctx.beginPath();
        ctx.arc(x, y, 1.5 / camera.zoom, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  /**
   * Draw walls as thick lines from (x1,y1) to (x2,y2).
   */
  private drawWalls(ctx: CanvasRenderingContext2D, walls: Wall[]): void {
    for (const wall of walls) {
      const wd = wall.toData();
      ctx.save();
      ctx.beginPath();
      ctx.strokeStyle = THEME.wall;
      ctx.lineWidth = wd.thickness || 8;
      ctx.lineCap = 'round';
      ctx.moveTo(wd.x1, wd.y1);
      ctx.lineTo(wd.x2, wd.y2);
      ctx.stroke();
      ctx.restore();
    }
  }

  /**
   * Draw openings (doors and windows) along their parent walls.
   */
  private drawOpenings(
    ctx: CanvasRenderingContext2D,
    openings: Opening[],
    walls: Wall[],
  ): void {
    for (const opening of openings) {
      const od = opening.toData();
      const parentWall = walls.find((w) => w.toData().id === od.wallId);
      if (!parentWall) continue;

      const wd = parentWall.toData();
      const pos = opening.getWorldPosition(parentWall);

      // Wall direction vector
      const dx = wd.x2 - wd.x1;
      const dy = wd.y2 - wd.y1;
      const wallLen = Math.sqrt(dx * dx + dy * dy);
      if (wallLen === 0) continue;

      const nx = dx / wallLen; // unit direction along wall
      const ny = dy / wallLen;
      const px = -ny; // perpendicular direction
      const py = nx;

      const halfWidth = od.width / 2;
      const thickness = wd.thickness || 8;

      ctx.save();

      if (od.type === 'door') {
        // Clear a gap in the wall (draw white rectangle over wall)
        ctx.fillStyle = THEME.background;
        ctx.beginPath();
        ctx.moveTo(
          pos.x - nx * halfWidth - px * thickness,
          pos.y - ny * halfWidth - py * thickness,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth - px * thickness,
          pos.y + ny * halfWidth - py * thickness,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth + px * thickness,
          pos.y + ny * halfWidth + py * thickness,
        );
        ctx.lineTo(
          pos.x - nx * halfWidth + px * thickness,
          pos.y - ny * halfWidth + py * thickness,
        );
        ctx.closePath();
        ctx.fill();

        // Draw quarter-circle arc showing swing direction
        const direction = od.direction ?? 1;
        const startAngle = Math.atan2(ny, nx);
        ctx.beginPath();
        ctx.strokeStyle = THEME.wall;
        ctx.lineWidth = 1;
        ctx.arc(
          pos.x - nx * halfWidth,
          pos.y - ny * halfWidth,
          od.width,
          startAngle + (direction > 0 ? -Math.PI / 2 : 0),
          startAngle + (direction > 0 ? 0 : Math.PI / 2),
        );
        ctx.stroke();
      } else {
        // Window: clear gap and draw two parallel lines
        ctx.fillStyle = THEME.background;
        ctx.beginPath();
        ctx.moveTo(
          pos.x - nx * halfWidth - px * thickness,
          pos.y - ny * halfWidth - py * thickness,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth - px * thickness,
          pos.y + ny * halfWidth - py * thickness,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth + px * thickness,
          pos.y + ny * halfWidth + py * thickness,
        );
        ctx.lineTo(
          pos.x - nx * halfWidth + px * thickness,
          pos.y - ny * halfWidth + py * thickness,
        );
        ctx.closePath();
        ctx.fill();

        // Two parallel lines across the opening
        const offset = thickness * 0.3;
        ctx.beginPath();
        ctx.strokeStyle = THEME.wall;
        ctx.lineWidth = 1.5;
        ctx.moveTo(
          pos.x - nx * halfWidth + px * offset,
          pos.y - ny * halfWidth + py * offset,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth + px * offset,
          pos.y + ny * halfWidth + py * offset,
        );
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(
          pos.x - nx * halfWidth - px * offset,
          pos.y - ny * halfWidth - py * offset,
        );
        ctx.lineTo(
          pos.x + nx * halfWidth - px * offset,
          pos.y + ny * halfWidth - py * offset,
        );
        ctx.stroke();
      }

      ctx.restore();
    }
  }

  /**
   * Draw furniture items based on their type shape.
   */
  private drawFurniture(
    ctx: CanvasRenderingContext2D,
    items: FurnitureItem[],
    typeRegistry: Map<string, FurnitureType>,
  ): void {
    for (const item of items) {
      const fd = item.toData();
      const furnitureType = typeRegistry.get(fd.typeId);
      const shape: FurnitureTypeConfig['shape'] = furnitureType?.shape ?? 'rectangle';
      const label = furnitureType?.label ?? fd.typeId;

      ctx.save();
      ctx.translate(fd.x, fd.y);
      ctx.rotate(fd.rotation);

      ctx.fillStyle = THEME.furnitureFill;
      ctx.strokeStyle = THEME.furnitureStroke;
      ctx.lineWidth = 1;

      const halfW = fd.width / 2;
      const halfH = fd.height / 2;

      if (shape === 'circle') {
        const radius = Math.min(halfW, halfH);
        ctx.beginPath();
        ctx.arc(0, 0, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else if (shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(0, 0, halfW, halfH, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        // rectangle (default)
        ctx.fillRect(-halfW, -halfH, fd.width, fd.height);
        ctx.strokeRect(-halfW, -halfH, fd.width, fd.height);
      }

      // Centered label
      ctx.fillStyle = THEME.furnitureLabel;
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(label, 0, 0);

      ctx.restore();
    }
  }

  /**
   * Draw selection overlay: dashed border and handles (edit mode)
   * or glow (view mode).
   */
  private drawSelection(
    ctx: CanvasRenderingContext2D,
    selectedItem: FurnitureItem,
    mode: 'edit' | 'view',
    typeRegistry: Map<string, FurnitureType>,
  ): void {
    const fd = selectedItem.toData();
    const halfW = fd.width / 2;
    const halfH = fd.height / 2;

    ctx.save();
    ctx.translate(fd.x, fd.y);
    ctx.rotate(fd.rotation);

    if (mode === 'edit') {
      // Dashed selection border
      ctx.strokeStyle = THEME.selection;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 3]);
      ctx.strokeRect(-halfW - 4, -halfH - 4, fd.width + 8, fd.height + 8);
      ctx.setLineDash([]);

      // Corner handles
      const handleSize = 6;
      const corners = [
        { x: -halfW, y: -halfH },
        { x: halfW, y: -halfH },
        { x: halfW, y: halfH },
        { x: -halfW, y: halfH },
      ];
      ctx.fillStyle = THEME.selection;
      for (const corner of corners) {
        ctx.fillRect(
          corner.x - handleSize / 2,
          corner.y - handleSize / 2,
          handleSize,
          handleSize,
        );
      }

      // Rotation handle above
      ctx.beginPath();
      ctx.strokeStyle = THEME.selection;
      ctx.lineWidth = 1;
      ctx.setLineDash([]);
      ctx.moveTo(0, -halfH - 4);
      ctx.lineTo(0, -halfH - 20);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -halfH - 20, 4, 0, Math.PI * 2);
      ctx.fillStyle = THEME.selection;
      ctx.fill();
    } else {
      // View mode: glow (manual multi-stroke for consistent rendering)
      ctx.strokeStyle = THEME.selectionGlow;
      ctx.lineWidth = 8;
      ctx.strokeRect(-halfW - 2, -halfH - 2, fd.width + 4, fd.height + 4);
      ctx.strokeStyle = THEME.selection;
      ctx.lineWidth = 2;
      ctx.strokeRect(-halfW - 2, -halfH - 2, fd.width + 4, fd.height + 4);
    }

    ctx.restore();
  }

  /**
   * Draw selection overlay for a wall segment.
   */
  private drawWallSelection(
    ctx: CanvasRenderingContext2D,
    wall: Wall,
  ): void {
    const wd = wall.toData();
    ctx.save();
    ctx.strokeStyle = THEME.selection;
    ctx.lineWidth = (wd.thickness || 8) + 4;
    ctx.lineCap = 'round';
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.moveTo(wd.x1, wd.y1);
    ctx.lineTo(wd.x2, wd.y2);
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Endpoint handles
    const handleSize = 6;
    ctx.fillStyle = THEME.selection;
    ctx.fillRect(wd.x1 - handleSize / 2, wd.y1 - handleSize / 2, handleSize, handleSize);
    ctx.fillRect(wd.x2 - handleSize / 2, wd.y2 - handleSize / 2, handleSize, handleSize);
    ctx.restore();
  }

  /**
   * Draw selection overlay for an opening.
   */
  private drawOpeningSelection(
    ctx: CanvasRenderingContext2D,
    opening: Opening,
    parentWall: Wall,
  ): void {
    const pos = opening.getWorldPosition(parentWall);
    const od = opening.toData();
    ctx.save();
    ctx.strokeStyle = THEME.selection;
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, od.width / 2 + 4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  /**
   * Draw hover highlight for items in view mode.
   */
  private drawHover(
    ctx: CanvasRenderingContext2D,
    hoveredItem: FurnitureItem,
    typeRegistry: Map<string, FurnitureType>,
  ): void {
    const fd = hoveredItem.toData();
    const halfW = fd.width / 2;
    const halfH = fd.height / 2;

    ctx.save();
    ctx.translate(fd.x, fd.y);
    ctx.rotate(fd.rotation);

    ctx.strokeStyle = THEME.selection;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.5;
    ctx.strokeRect(-halfW - 2, -halfH - 2, fd.width + 4, fd.height + 4);
    ctx.globalAlpha = 1;

    ctx.restore();
  }

  /**
   * Draw tool preview (ghost line, shape, or opening indicator).
   */
  private drawToolPreview(
    ctx: CanvasRenderingContext2D,
    preview: ToolPreview,
  ): void {
    ctx.save();

    if (preview.type === 'line') {
      const data = preview.data as {
        x1: number;
        y1: number;
        x2: number;
        y2: number;
        snapPoint?: { x: number; y: number };
      };
      ctx.strokeStyle = THEME.preview;
      ctx.lineWidth = 4;
      ctx.setLineDash([8, 4]);
      ctx.beginPath();
      ctx.moveTo(data.x1, data.y1);
      ctx.lineTo(data.x2, data.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Snap indicator
      if (data.snapPoint) {
        ctx.fillStyle = THEME.selection;
        ctx.beginPath();
        ctx.arc(data.snapPoint.x, data.snapPoint.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (preview.type === 'shape') {
      const data = preview.data as {
        x: number;
        y: number;
        width: number;
        height: number;
        shape?: string;
      };
      ctx.strokeStyle = THEME.preview;
      ctx.lineWidth = 1.5;
      ctx.setLineDash([6, 3]);

      if (data.shape === 'circle') {
        const radius = Math.min(data.width, data.height) / 2;
        ctx.beginPath();
        ctx.arc(data.x, data.y, radius, 0, Math.PI * 2);
        ctx.stroke();
      } else if (data.shape === 'ellipse') {
        ctx.beginPath();
        ctx.ellipse(
          data.x,
          data.y,
          data.width / 2,
          data.height / 2,
          0,
          0,
          Math.PI * 2,
        );
        ctx.stroke();
      } else {
        // rectangle (default)
        ctx.strokeRect(
          data.x - data.width / 2,
          data.y - data.height / 2,
          data.width,
          data.height,
        );
      }

      ctx.setLineDash([]);
    } else if (preview.type === 'opening') {
      const data = preview.data as {
        x: number;
        y: number;
        width: number;
        openingType?: 'door' | 'window';
      };
      ctx.strokeStyle = THEME.preview;
      ctx.lineWidth = 2;
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc(data.x, data.y, data.width / 2, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    ctx.restore();
  }
}
