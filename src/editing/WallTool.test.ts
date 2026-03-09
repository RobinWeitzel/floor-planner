// ---------------------------------------------------------------------------
// Tests for WallTool — wall drawing with chaining and snap support
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach, vi, afterEach } from 'vitest';
import { WallTool } from './WallTool';
import { FloorPlan } from '../model/FloorPlan';
import { SnapEngine } from './SnapEngine';
import { History } from './History';
import { EventBus } from '../interaction/EventBus';
import { resetIdCounter } from '../model/id';
import { resolveShortcuts } from '../core/shortcuts';
import type { FloorPlanData, FloorPlannerEventMap } from '../api/types';

describe('WallTool', () => {
  let plan: FloorPlan;
  let snapEngine: SnapEngine;
  let history: History<FloorPlanData>;
  let eventBus: EventBus<FloorPlannerEventMap>;
  let tool: WallTool;
  const mouseEvent = {} as MouseEvent;

  beforeEach(() => {
    resetIdCounter();
    plan = FloorPlan.create();
    snapEngine = new SnapEngine({ grid: true, endpoint: false, gridSize: 10 });
    history = new History<FloorPlanData>();
    eventBus = new EventBus<FloorPlannerEventMap>();
    tool = new WallTool(plan, snapEngine, history, eventBus, resolveShortcuts());
    tool.activate();
  });

  // ---- Name -----------------------------------------------------------------

  it('has name "wall"', () => {
    expect(tool.name).toBe('wall');
  });

  // ---- First click sets start point -----------------------------------------

  it('first click sets start point, no wall created yet', () => {
    tool.onMouseDown({ x: 12, y: 18 }, mouseEvent);

    // No wall created after single click
    expect(plan.getWalls()).toHaveLength(0);
  });

  // ---- Second click creates wall --------------------------------------------

  it('second click creates wall between start and end', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);

    const walls = plan.getWalls();
    expect(walls).toHaveLength(1);
    const wd = walls[0].toData();
    expect(wd.x1).toBe(0);
    expect(wd.y1).toBe(0);
    expect(wd.x2).toBe(100);
    expect(wd.y2).toBe(0);
  });

  // ---- Chaining: end becomes new start --------------------------------------

  it('after wall created, end becomes new start (chaining)', () => {
    vi.useFakeTimers();

    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    vi.advanceTimersByTime(500); // well past double-click threshold
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);
    vi.advanceTimersByTime(500);
    // Now start should be (100, 0); clicking again creates a second wall
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);

    const walls = plan.getWalls();
    expect(walls).toHaveLength(2);
    const wd2 = walls[1].toData();
    expect(wd2.x1).toBe(100);
    expect(wd2.y1).toBe(0);
    expect(wd2.x2).toBe(100);
    expect(wd2.y2).toBe(100);

    vi.useRealTimers();
  });

  // ---- Escape cancels chain -------------------------------------------------

  it('Escape key cancels current chain, returns to idle state', () => {
    vi.useFakeTimers();

    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onKeyDown({ key: 'Escape' } as KeyboardEvent);

    vi.advanceTimersByTime(500);
    // Now clicking should set a new start point, not create a wall
    tool.onMouseDown({ x: 50, y: 50 }, mouseEvent);
    expect(plan.getWalls()).toHaveLength(0);

    vi.advanceTimersByTime(500);
    // Second click after new start creates a wall
    tool.onMouseDown({ x: 100, y: 50 }, mouseEvent);
    expect(plan.getWalls()).toHaveLength(1);

    vi.useRealTimers();
  });

  // ---- Double-click ends the chain ------------------------------------------

  it('double-click ends the chain (places wall then resets)', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);

    // Simulate double-click with very short interval
    const now = Date.now();
    // We need to simulate rapid clicks. Use the tool directly with manipulated timing.
    // First click at (100, 0) creates wall, then double-click detection resets start.
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);

    // Force a quick second click to trigger double-click (within 300ms)
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);

    // The double-click at same point should have: created a second (degenerate) wall
    // and reset start to null. But actually the second rapid click also creates a wall
    // from the chained start. Let's check that the start was reset.
    // After reset, next click should set start, not create a wall.
    tool.onMouseDown({ x: 200, y: 200 }, mouseEvent);

    // If chain was reset, clicking once only sets start — no new wall from (100,0) to (200,200)
    // Walls: first (0,0)→(100,0), second (100,0)→(100,0) (degenerate from double-click)
    // Third click just sets start. So no wall from (100,0) to (200,200).
    const walls = plan.getWalls();
    // 2 walls: the initial + the degenerate double-click one
    expect(walls).toHaveLength(2);
  });

  // ---- getPreview returns ghost line when drawing ----------------------------

  it('getPreview returns ghost line from start to current cursor position when drawing', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseMove({ x: 50, y: 50 }, mouseEvent);

    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    expect(preview!.type).toBe('line');
    const data = preview!.data as { x1: number; y1: number; x2: number; y2: number };
    expect(data.x1).toBe(0);
    expect(data.y1).toBe(0);
    expect(data.x2).toBe(50);
    expect(data.y2).toBe(50);
  });

  // ---- getPreview returns null when not drawing -----------------------------

  it('getPreview returns null when not drawing', () => {
    expect(tool.getPreview()).toBeNull();
  });

  it('getPreview returns null after Escape cancels drawing', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseMove({ x: 50, y: 50 }, mouseEvent);
    tool.onKeyDown({ key: 'Escape' } as KeyboardEvent);

    expect(tool.getPreview()).toBeNull();
  });

  // ---- Snap is applied to click points --------------------------------------

  it('snap is applied to click points', () => {
    vi.useFakeTimers();

    // gridSize=10, so (12, 18) snaps to (10, 20)
    tool.onMouseDown({ x: 12, y: 18 }, mouseEvent);
    vi.advanceTimersByTime(500);
    tool.onMouseDown({ x: 97, y: 3 }, mouseEvent);

    const walls = plan.getWalls();
    expect(walls).toHaveLength(1);
    const wd = walls[0].toData();
    expect(wd.x1).toBe(10);
    expect(wd.y1).toBe(20);
    expect(wd.x2).toBe(100);
    expect(wd.y2).toBe(0);

    vi.useRealTimers();
  });

  // ---- deactivate resets state ----------------------------------------------

  it('deactivate resets state', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseMove({ x: 50, y: 50 }, mouseEvent);
    tool.deactivate();

    expect(tool.getPreview()).toBeNull();

    // After reactivation, click should set new start, not continue from old
    tool.activate();
    tool.onMouseDown({ x: 10, y: 10 }, mouseEvent);
    expect(plan.getWalls()).toHaveLength(0);
  });

  // ---- History snapshot pushed after wall creation --------------------------

  it('pushes history snapshot after wall creation', () => {
    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);

    expect(history.canUndo).toBe(true);
  });

  // ---- Events emitted after wall creation -----------------------------------

  it('emits tool:complete and change events after wall creation', () => {
    const toolCompleteEvents: unknown[] = [];
    const changeEvents: unknown[] = [];
    eventBus.on('tool:complete', (data) => toolCompleteEvents.push(data));
    eventBus.on('change', (data) => changeEvents.push(data));

    tool.onMouseDown({ x: 0, y: 0 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);

    expect(toolCompleteEvents).toHaveLength(1);
    expect(changeEvents).toHaveLength(1);
  });
});
