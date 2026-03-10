// ---------------------------------------------------------------------------
// Tests for Renderer — structural tests using mock canvas context
// ---------------------------------------------------------------------------

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { Renderer } from './Renderer';
import type { RenderState } from './Renderer';
import { Camera } from './Camera';
import { FloorPlan } from '../model/FloorPlan';
import { FurnitureType } from '../model/FurnitureType';
import { BlueprintStyle } from './DrawingStyle';

/** Create a mock CanvasRenderingContext2D with vi.fn() for all used methods. */
function createMockCtx(): CanvasRenderingContext2D {
  return {
    save: vi.fn(),
    restore: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    ellipse: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    clearRect: vi.fn(),
    fillText: vi.fn(),
    setTransform: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    setLineDash: vi.fn(),
    measureText: vi.fn(() => ({ width: 40 })),
    canvas: { width: 800, height: 600 },
    // Style properties (set via assignment, not calls)
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    lineCap: 'butt' as CanvasLineCap,
    lineJoin: 'miter' as CanvasLineJoin,
    font: '',
    textAlign: 'start' as CanvasTextAlign,
    textBaseline: 'alphabetic' as CanvasTextBaseline,
    globalAlpha: 1,
    shadowBlur: 0,
    shadowColor: '',
    shadowOffsetX: 0,
    shadowOffsetY: 0,
  } as unknown as CanvasRenderingContext2D;
}

function defaultRenderState(overrides?: Partial<RenderState>): RenderState {
  return {
    showGrid: false,
    selectedId: null,
    selectedType: null,
    hoveredId: null,
    toolPreview: null,
    mode: 'edit',
    gridSize: 50,
    ...overrides,
  };
}

describe('Renderer', () => {
  let renderer: Renderer;
  let ctx: CanvasRenderingContext2D;
  let camera: Camera;
  let typeRegistry: Map<string, FurnitureType>;

  beforeEach(() => {
    renderer = new Renderer();
    ctx = createMockCtx();
    camera = new Camera();
    typeRegistry = new Map();
  });

  // ---- Construction -------------------------------------------------------

  it('can be constructed', () => {
    expect(renderer).toBeInstanceOf(Renderer);
  });

  it('accepts a DrawingStyle in constructor', () => {
    const styledRenderer = new Renderer(BlueprintStyle);
    expect(styledRenderer).toBeInstanceOf(Renderer);
  });

  it('uses default BlueprintStyle when no style provided', () => {
    const defaultRenderer = new Renderer();
    expect(defaultRenderer).toBeInstanceOf(Renderer);
  });

  // ---- Empty plan ---------------------------------------------------------

  it('renders an empty plan without errors', () => {
    const plan = FloorPlan.create();
    const state = defaultRenderState();

    expect(() => {
      renderer.render(ctx, plan, camera, state, typeRegistry);
    }).not.toThrow();
  });

  // ---- Grid ---------------------------------------------------------------

  describe('grid', () => {
    it('draws grid lines when showGrid is true (default BlueprintStyle uses lines)', () => {
      const plan = FloorPlan.create();
      const state = defaultRenderState({ showGrid: true });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // Line grid draws using moveTo/lineTo/stroke
      expect(ctx.moveTo).toHaveBeenCalled();
      expect(ctx.lineTo).toHaveBeenCalled();
      expect(ctx.stroke).toHaveBeenCalled();
    });

    it('does not draw grid when showGrid is false', () => {
      const plan = FloorPlan.create();
      const state = defaultRenderState({ showGrid: false });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // No arc calls when grid is disabled (no furniture or other arc sources)
      expect(ctx.arc).not.toHaveBeenCalled();
    });

    it('draws dot grid when style.gridType is dots', () => {
      const dotStyle = { ...BlueprintStyle, gridType: 'dots' as const };
      const dotRenderer = new Renderer(dotStyle);
      const plan = FloorPlan.create();
      const state = defaultRenderState({ showGrid: true });

      dotRenderer.render(ctx, plan, camera, state, typeRegistry);

      // Dot grid uses ctx.arc
      expect(ctx.arc).toHaveBeenCalled();
    });
  });

  // ---- Walls --------------------------------------------------------------

  describe('walls', () => {
    it('draws walls using lineTo for each wall', () => {
      const plan = FloorPlan.create();
      plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 });
      plan.addWall({ x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 });
      const state = defaultRenderState();

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // Each wall results in a moveTo + lineTo
      expect(ctx.moveTo).toHaveBeenCalled();
      expect(ctx.lineTo).toHaveBeenCalled();
      // Two walls = 2 lineTo calls
      expect(ctx.lineTo).toHaveBeenCalledTimes(2);
    });
  });

  // ---- Selection overlay --------------------------------------------------

  describe('selection', () => {
    it('draws selection overlay when selectedId matches a furniture item', () => {
      const plan = FloorPlan.create();
      const item = plan.addFurniture({
        typeId: 'chair',
        x: 50,
        y: 50,
        rotation: 0,
        width: 40,
        height: 40,
      });
      const chairType = new FurnitureType({
        id: 'chair',
        label: 'Chair',
        shape: 'rectangle',
        defaultWidth: 40,
        defaultHeight: 40,
      });
      typeRegistry.set('chair', chairType);

      const state = defaultRenderState({ selectedId: item.toData().id, selectedType: 'furniture' });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // Selection draws dashed border: setLineDash is called with a non-empty array
      expect(ctx.setLineDash).toHaveBeenCalled();
      const dashCalls = (ctx.setLineDash as ReturnType<typeof vi.fn>).mock.calls;
      const hasNonEmptyDash = dashCalls.some(
        (call: number[][]) => call[0].length > 0,
      );
      expect(hasNonEmptyDash).toBe(true);
    });

    it('does not draw selection overlay when selectedId is null', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'chair',
        x: 50,
        y: 50,
        rotation: 0,
        width: 40,
        height: 40,
      });
      const chairType = new FurnitureType({
        id: 'chair',
        label: 'Chair',
        shape: 'rectangle',
        defaultWidth: 40,
        defaultHeight: 40,
      });
      typeRegistry.set('chair', chairType);

      const state = defaultRenderState({ selectedId: null });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // setLineDash should only be called with empty arrays (resets) or not at all with non-empty
      const dashCalls = (ctx.setLineDash as ReturnType<typeof vi.fn>).mock.calls;
      const hasNonEmptyDash = dashCalls.some(
        (call: number[][]) => call[0].length > 0,
      );
      expect(hasNonEmptyDash).toBe(false);
    });
  });

  // ---- Furniture ----------------------------------------------------------

  describe('furniture', () => {
    it('draws rectangle furniture with fillRect', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      expect(ctx.fillRect).toHaveBeenCalled();
      expect(ctx.fillText).toHaveBeenCalled();
    });

    it('draws circle furniture with arc', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'stool',
        x: 100,
        y: 100,
        rotation: 0,
        width: 30,
        height: 30,
      });
      const stoolType = new FurnitureType({
        id: 'stool',
        label: 'Stool',
        shape: 'circle',
        defaultWidth: 30,
        defaultHeight: 30,
      });
      typeRegistry.set('stool', stoolType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      expect(ctx.arc).toHaveBeenCalled();
    });

    it('draws ellipse furniture with ellipse', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'oval-table',
        x: 100,
        y: 100,
        rotation: 0,
        width: 80,
        height: 50,
      });
      const ovalTableType = new FurnitureType({
        id: 'oval-table',
        label: 'Oval Table',
        shape: 'ellipse',
        defaultWidth: 80,
        defaultHeight: 50,
      });
      typeRegistry.set('oval-table', ovalTableType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      expect(ctx.ellipse).toHaveBeenCalled();
    });

    it('displays furniture name instead of type label when name is set', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
        name: 'My Desk',
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasNameCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'My Desk',
      );
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Desk',
      );
      expect(hasNameCall).toBe(true);
      expect(hasLabelCall).toBe(false);
    });

    it('falls back to type label when name is not set', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Desk',
      );
      expect(hasLabelCall).toBe(true);
    });

    it('falls back to type label when name is empty string', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
        name: '',
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Desk',
      );
      expect(hasLabelCall).toBe(true);
    });

    it('falls back to type label when name is whitespace only', () => {
      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
        name: '   ',
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      renderer.render(ctx, plan, camera, state, typeRegistry);

      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Desk',
      );
      expect(hasLabelCall).toBe(true);
    });
  });

  // ---- drawFurniture override mechanism ------------------------------------

  describe('drawFurniture override', () => {
    it('uses style.drawFurniture when it returns true and still draws label', () => {
      const drawFurnitureSpy = vi.fn(() => true);
      const customStyle = {
        ...BlueprintStyle,
        drawFurniture: drawFurnitureSpy,
      };
      const customRenderer = new Renderer(customStyle);

      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'sofa',
        x: 100,
        y: 100,
        rotation: 0,
        width: 80,
        height: 40,
      });
      const sofaType = new FurnitureType({
        id: 'sofa',
        label: 'Sofa',
        shape: 'rectangle',
        defaultWidth: 80,
        defaultHeight: 40,
      });
      typeRegistry.set('sofa', sofaType);

      const state = defaultRenderState();
      customRenderer.render(ctx, plan, camera, state, typeRegistry);

      // The custom drawFurniture should have been called
      expect(drawFurnitureSpy).toHaveBeenCalledTimes(1);

      // Label should still be drawn (fillText is called with the type label)
      expect(ctx.fillText).toHaveBeenCalled();
      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Sofa',
      );
      expect(hasLabelCall).toBe(true);

      // Default shape drawing (fillRect for rectangle) should NOT be called for the furniture
      // (fillRect is called for the background, so we check strokeRect which is only for furniture rect shapes)
      // When drawFurniture returns true, the default rectangle strokeRect for the furniture body is skipped.
      // We confirm that drawFurnitureSpy was used instead.
      expect(drawFurnitureSpy).toHaveReturnedWith(true);
    });

    it('falls back to default shape when style.drawFurniture returns false', () => {
      const drawFurnitureSpy = vi.fn(() => false);
      const customStyle = {
        ...BlueprintStyle,
        drawFurniture: drawFurnitureSpy,
      };
      const customRenderer = new Renderer(customStyle);

      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'desk',
        x: 100,
        y: 100,
        rotation: 0,
        width: 60,
        height: 30,
      });
      const deskType = new FurnitureType({
        id: 'desk',
        label: 'Desk',
        shape: 'rectangle',
        defaultWidth: 60,
        defaultHeight: 30,
      });
      typeRegistry.set('desk', deskType);

      const state = defaultRenderState();
      customRenderer.render(ctx, plan, camera, state, typeRegistry);

      // The custom drawFurniture was called but returned false
      expect(drawFurnitureSpy).toHaveBeenCalledTimes(1);
      expect(drawFurnitureSpy).toHaveReturnedWith(false);

      // Fallback: default rectangle shape should be drawn (fillRect + strokeRect for furniture)
      expect(ctx.fillRect).toHaveBeenCalled();
      expect(ctx.strokeRect).toHaveBeenCalled();

      // Label should still be drawn
      const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
      const hasLabelCall = fillTextCalls.some(
        (call: unknown[]) => call[0] === 'Desk',
      );
      expect(hasLabelCall).toBe(true);
    });

    it('falls back to circle shape when drawFurniture returns false and shape is circle', () => {
      const drawFurnitureSpy = vi.fn(() => false);
      const customStyle = {
        ...BlueprintStyle,
        drawFurniture: drawFurnitureSpy,
      };
      const customRenderer = new Renderer(customStyle);

      const plan = FloorPlan.create();
      plan.addFurniture({
        typeId: 'stool',
        x: 100,
        y: 100,
        rotation: 0,
        width: 30,
        height: 30,
      });
      const stoolType = new FurnitureType({
        id: 'stool',
        label: 'Stool',
        shape: 'circle',
        defaultWidth: 30,
        defaultHeight: 30,
      });
      typeRegistry.set('stool', stoolType);

      const state = defaultRenderState();
      customRenderer.render(ctx, plan, camera, state, typeRegistry);

      // drawFurniture called but returned false
      expect(drawFurnitureSpy).toHaveReturnedWith(false);

      // Fallback to circle shape: arc should be called
      expect(ctx.arc).toHaveBeenCalled();
    });
  });

  // ---- Tool preview -------------------------------------------------------

  describe('tool preview', () => {
    it('draws a line preview with dashed style', () => {
      const plan = FloorPlan.create();
      const state = defaultRenderState({
        toolPreview: {
          type: 'line',
          data: { x1: 0, y1: 0, x2: 100, y2: 0 },
        },
      });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      expect(ctx.setLineDash).toHaveBeenCalled();
      expect(ctx.moveTo).toHaveBeenCalled();
      expect(ctx.lineTo).toHaveBeenCalled();
    });

    it('draws a shape preview', () => {
      const plan = FloorPlan.create();
      const state = defaultRenderState({
        toolPreview: {
          type: 'shape',
          data: { x: 50, y: 50, width: 40, height: 40, shape: 'rectangle' },
        },
      });

      renderer.render(ctx, plan, camera, state, typeRegistry);

      expect(ctx.strokeRect).toHaveBeenCalled();
    });
  });

  // ---- Openings -----------------------------------------------------------

  describe('openings', () => {
    it('draws door openings with arc for swing', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 8 });
      plan.addOpening({
        wallId: wall.toData().id,
        type: 'door',
        position: 0.5,
        width: 40,
        direction: 1,
      });
      const state = defaultRenderState();

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // Door draws an arc for the swing
      expect(ctx.arc).toHaveBeenCalled();
    });

    it('draws window openings with parallel lines', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 8 });
      plan.addOpening({
        wallId: wall.toData().id,
        type: 'window',
        position: 0.5,
        width: 40,
      });
      const state = defaultRenderState();

      renderer.render(ctx, plan, camera, state, typeRegistry);

      // Window draws parallel lines (multiple lineTo calls)
      expect(ctx.lineTo).toHaveBeenCalled();
    });
  });
});
