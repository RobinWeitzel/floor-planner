import { describe, it, expect, vi } from 'vitest';
import { BlueprintStyle } from './DrawingStyle';
import { FurnitureItem } from '../model/FurnitureItem';

function createMockCtx(): CanvasRenderingContext2D {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    arcTo: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    fillText: vi.fn(),
    setLineDash: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    canvas: { width: 800, height: 600 },
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt' as CanvasLineCap,
    font: '',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
  } as unknown as CanvasRenderingContext2D;
}

describe('BlueprintStyle', () => {
  it('provides all required DrawingStyle properties', () => {
    const style = BlueprintStyle;

    // Color properties
    expect(style.background).toBe('#1E6EB6');
    expect(style.wall).toBe('#FFFFFF');
    expect(style.wallFill).toBe('#FFFFFF');
    expect(style.furnitureFill).toBe('transparent');
    expect(style.furnitureStroke).toBe('#FFFFFF');
    expect(style.furnitureLabel).toBe('rgba(255,255,255,0.8)');
    expect(style.grid).toBe('rgba(255,255,255,0.08)');
    expect(style.gridMajor).toBe('rgba(255,255,255,0.18)');
    expect(style.selection).toBe('#FFD700');
    expect(style.selectionGlow).toBe('rgba(255,215,0,0.3)');
    expect(style.preview).toBe('rgba(255,255,255,0.4)');
    expect(style.openingClear).toBe('#1E6EB6');

    // Line properties
    expect(style.wallLineCap).toBe('butt');

    // Grid type
    expect(style.gridType).toBe('lines');

    // Furniture drawing method
    expect(typeof style.drawFurniture).toBe('function');
  });
});

describe('BlueprintStyle.drawFurniture', () => {
  const knownTypes = [
    'sofa', 'table', 'bed', 'chair', 'bathtub', 'toilet', 'sink',
    'wardrobe', 'closet', 'dresser', 'shelf-unit',
  ];

  for (const typeId of knownTypes) {
    it(`handles "${typeId}" and returns true`, () => {
      const ctx = createMockCtx();
      const item = new FurnitureItem({
        id: 'test-1',
        typeId,
        x: 50,
        y: 50,
        rotation: 0,
        width: 60,
        height: 40,
      });

      const result = BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 20);
      expect(result).toBe(true);
    });
  }

  it('returns false for unknown typeId', () => {
    const ctx = createMockCtx();
    const item = new FurnitureItem({
      id: 'test-2',
      typeId: 'unknown-thing',
      x: 50,
      y: 50,
      rotation: 0,
      width: 60,
      height: 40,
    });

    const result = BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 20);
    expect(result).toBe(false);
  });

  it('drawWardrobe renders top-down silhouette with front-edge door split', () => {
    const ctx = createMockCtx();
    const item = new FurnitureItem({
      id: 'w-1', typeId: 'wardrobe', x: 50, y: 50, rotation: 0, width: 60, height: 90,
    });

    BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 45);

    // Should draw outer rectangle
    expect(ctx.strokeRect).toHaveBeenCalledWith(-30, -45, 60, 90);
    // Should draw a short door-split line at front (bottom) edge, not full height
    const moveToArgs = (ctx.moveTo as any).mock.calls;
    // At least one moveTo should be at x=0 (center) near hh (front edge)
    const hasFrontSplit = moveToArgs.some(
      (args: number[]) => args[0] === 0 && args[1] > 30
    );
    expect(hasFrontSplit).toBe(true);
    // Should have small handle dots (filled circles via arc+fill)
    expect(ctx.arc).toHaveBeenCalled();
    expect(ctx.fill).toHaveBeenCalled();
  });

  it('drawDresser renders top-down silhouette with front-edge handle dots', () => {
    const ctx = createMockCtx();
    const item = new FurnitureItem({
      id: 'd-1', typeId: 'dresser', x: 50, y: 50, rotation: 0, width: 60, height: 45,
    });

    BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 22.5);

    // Should draw outer rectangle
    expect(ctx.strokeRect).toHaveBeenCalledWith(-30, -22.5, 60, 45);
    // Should have 3 handle dots (arc+fill calls) along front edge
    // No horizontal drawer lines (no moveTo/lineTo spanning full width)
    expect(ctx.arc).toHaveBeenCalledTimes(3);
    expect(ctx.fill).toHaveBeenCalledTimes(3);
  });

  it('drawShelfUnit renders top-down silhouette with corner posts', () => {
    const ctx = createMockCtx();
    const item = new FurnitureItem({
      id: 's-1', typeId: 'shelf-unit', x: 50, y: 50, rotation: 0, width: 70, height: 30,
    });

    BlueprintStyle.drawFurniture!(ctx, item, undefined, 35, 15);

    // Should draw 4 corner post rectangles (fillRect calls)
    expect(ctx.fillRect).toHaveBeenCalledTimes(4);
    // Should draw connecting edge lines between posts
    expect(ctx.stroke).toHaveBeenCalled();
    // Should use thinner line for front/back edges (save/restore pair)
    expect(ctx.save).toHaveBeenCalled();
    expect(ctx.restore).toHaveBeenCalled();
  });

  it('handles typeId case-insensitively', () => {
    const ctx = createMockCtx();
    const item = new FurnitureItem({
      id: 'test-3',
      typeId: 'SOFA',
      x: 50,
      y: 50,
      rotation: 0,
      width: 80,
      height: 35,
    });

    const result = BlueprintStyle.drawFurniture!(ctx, item, undefined, 40, 17.5);
    expect(result).toBe(true);
  });
});
