// ---------------------------------------------------------------------------
// Tests for OpeningTool — place doors and windows on walls
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { OpeningTool } from './OpeningTool';
import { FloorPlan } from '../model/FloorPlan';
import { SnapEngine } from './SnapEngine';
import { History } from './History';
import { EventBus } from '../interaction/EventBus';
import { resetIdCounter } from '../model/id';
import type { FloorPlanData, FloorPlannerEventMap } from '../api/types';

describe('OpeningTool', () => {
  let plan: FloorPlan;
  let snapEngine: SnapEngine;
  let history: History<FloorPlanData>;
  let eventBus: EventBus<FloorPlannerEventMap>;
  let tool: OpeningTool;
  const mouseEvent = {} as MouseEvent;

  beforeEach(() => {
    resetIdCounter();
    plan = FloorPlan.create();
    snapEngine = new SnapEngine({ grid: false, endpoint: false });
    history = new History<FloorPlanData>();
    eventBus = new EventBus<FloorPlannerEventMap>();
    tool = new OpeningTool(plan, snapEngine, history, eventBus);
  });

  // ---- Name -----------------------------------------------------------------

  it('has name "opening"', () => {
    expect(tool.name).toBe('opening');
  });

  // ---- Activated with type: door or window ----------------------------------

  it('activated with type "door"', () => {
    tool.activate({ type: 'door' });
    // Verify by hovering near a wall and checking preview
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    tool.onMouseMove({ x: 100, y: 2 }, mouseEvent);
    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    expect(preview!.type).toBe('opening');
    const data = preview!.data as { openingType: string };
    expect(data.openingType).toBe('door');
  });

  it('activated with type "window"', () => {
    tool.activate({ type: 'window' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    tool.onMouseMove({ x: 100, y: 2 }, mouseEvent);
    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    const data = preview!.data as { openingType: string };
    expect(data.openingType).toBe('window');
  });

  // ---- Hover near wall: getPreview returns opening snapped to wall ----------

  it('hover near wall returns preview snapped to wall', () => {
    tool.activate({ type: 'door' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    tool.onMouseMove({ x: 100, y: 5 }, mouseEvent);
    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    expect(preview!.type).toBe('opening');
    const data = preview!.data as {
      wallId: string;
      position: number;
      openingType: string;
      point: { x: number; y: number };
    };
    expect(data.wallId).toBeDefined();
    expect(data.position).toBeCloseTo(0.5, 1);
    expect(data.point.y).toBe(0); // snapped to wall at y=0
  });

  // ---- Click places opening on wall -----------------------------------------

  it('click when snap result exists places opening on the wall', () => {
    tool.activate({ type: 'door' });
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const wallId = wall.toData().id;

    // Hover near wall to get snap result
    tool.onMouseMove({ x: 100, y: 5 }, mouseEvent);
    // Click to place
    tool.onMouseDown({ x: 100, y: 5 }, mouseEvent);

    const openings = plan.getOpenings();
    expect(openings).toHaveLength(1);
    const od = openings[0].toData();
    expect(od.wallId).toBe(wallId);
    expect(od.type).toBe('door');
    expect(od.position).toBeCloseTo(0.5, 1);
    expect(od.width).toBe(40);
    expect(od.direction).toBe(1);
  });

  // ---- Click far from wall: no placement ------------------------------------

  it('click far from any wall does not place opening', () => {
    tool.activate({ type: 'door' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    // Hover far from wall (tolerance is 30 by default in SnapEngine)
    tool.onMouseMove({ x: 100, y: 500 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 500 }, mouseEvent);

    expect(plan.getOpenings()).toHaveLength(0);
  });

  // ---- Door direction defaults to 1 ----------------------------------------

  it('door direction defaults to 1', () => {
    tool.activate({ type: 'door' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    tool.onMouseMove({ x: 100, y: 5 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 5 }, mouseEvent);

    const od = plan.getOpenings()[0].toData();
    expect(od.direction).toBe(1);
  });

  // ---- Window placement (no direction) --------------------------------------

  it('window placement does not set direction', () => {
    tool.activate({ type: 'window' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    tool.onMouseMove({ x: 50, y: 5 }, mouseEvent);
    tool.onMouseDown({ x: 50, y: 5 }, mouseEvent);

    const od = plan.getOpenings()[0].toData();
    expect(od.type).toBe('window');
    // Windows should not have direction set (undefined)
    expect(od.direction).toBeUndefined();
  });

  // ---- History pushed and events emitted on placement -----------------------

  it('pushes history and emits events on placement', () => {
    history.push(plan.toData()); // initial state

    const toolCompleteEvents: unknown[] = [];
    const changeEvents: unknown[] = [];
    eventBus.on('tool:complete', (data) => toolCompleteEvents.push(data));
    eventBus.on('change', (data) => changeEvents.push(data));

    tool.activate({ type: 'door' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    tool.onMouseMove({ x: 100, y: 5 }, mouseEvent);
    tool.onMouseDown({ x: 100, y: 5 }, mouseEvent);

    expect(history.canUndo).toBe(true);
    expect(toolCompleteEvents).toHaveLength(1);
    expect(changeEvents).toHaveLength(1);
  });

  // ---- getPreview returns null when far from walls --------------------------

  it('getPreview returns null when far from any wall', () => {
    tool.activate({ type: 'door' });
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    tool.onMouseMove({ x: 100, y: 500 }, mouseEvent);
    expect(tool.getPreview()).toBeNull();
  });

  // ---- getPreview returns null when no walls exist --------------------------

  it('getPreview returns null when no walls exist', () => {
    tool.activate({ type: 'door' });
    tool.onMouseMove({ x: 100, y: 5 }, mouseEvent);
    expect(tool.getPreview()).toBeNull();
  });
});
