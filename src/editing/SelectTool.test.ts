// ---------------------------------------------------------------------------
// Tests for SelectTool — select, move, and delete floor-plan items
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { SelectTool } from './SelectTool';
import { FloorPlan } from '../model/FloorPlan';
import { SnapEngine } from './SnapEngine';
import { History } from './History';
import { EventBus } from '../interaction/EventBus';
import { HitTester } from '../core/HitTester';
import { FurnitureType } from '../model/FurnitureType';
import { resetIdCounter } from '../model/id';
import { resolveShortcuts } from '../core/shortcuts';
import type { FloorPlanData, FloorPlannerEventMap } from '../api/types';

describe('SelectTool', () => {
  let plan: FloorPlan;
  let snapEngine: SnapEngine;
  let history: History<FloorPlanData>;
  let eventBus: EventBus<FloorPlannerEventMap>;
  let hitTester: HitTester;
  let typeRegistry: Map<string, FurnitureType>;
  let tool: SelectTool;
  const mouseEvent = {} as MouseEvent;

  beforeEach(() => {
    resetIdCounter();
    plan = FloorPlan.create();
    snapEngine = new SnapEngine({ grid: false, endpoint: false });
    history = new History<FloorPlanData>();
    eventBus = new EventBus<FloorPlannerEventMap>();
    typeRegistry = new Map<string, FurnitureType>();
    typeRegistry.set('chair', new FurnitureType({
      id: 'chair',
      label: 'Chair',
      shape: 'rectangle',
      defaultWidth: 40,
      defaultHeight: 40,
    }));
    hitTester = new HitTester(plan, typeRegistry);
    tool = new SelectTool(plan, hitTester, snapEngine, history, eventBus, resolveShortcuts());
    tool.activate();
  });

  // ---- Name -----------------------------------------------------------------

  it('has name "select"', () => {
    expect(tool.name).toBe('select');
  });

  // ---- Click on furniture: selects it ---------------------------------------

  it('click on furniture selects it and sets selectedId', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });
    const itemId = item.toData().id;

    // Click at center of furniture
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);

    expect(tool.getSelectedId()).toBe(itemId);
    expect(tool.getSelectedType()).toBe('furniture');
  });

  // ---- Click on wall: selects it --------------------------------------------

  it('click on wall selects it', () => {
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const wallId = wall.toData().id;

    // Click near the wall (within tolerance)
    tool.onMouseDown({ x: 100, y: 2 }, mouseEvent);

    expect(tool.getSelectedId()).toBe(wallId);
    expect(tool.getSelectedType()).toBe('wall');
  });

  // ---- Click on empty space: deselects --------------------------------------

  it('click on empty space deselects (selectedId = null)', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    // First select it
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).not.toBeNull();

    // Click on empty space
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseDown({ x: 500, y: 500 }, mouseEvent);

    expect(tool.getSelectedId()).toBeNull();
    expect(tool.getSelectedType()).toBeNull();
  });

  // ---- Drag selected furniture: position updated ----------------------------

  it('drag selected furniture updates item position', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });
    const itemId = item.toData().id;

    // MouseDown on furniture (selects and starts drag)
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(itemId);

    // MouseMove to new position
    tool.onMouseMove({ x: 150, y: 120 }, mouseEvent);

    // Check furniture position updated
    const updated = plan.getFurniture().find(f => f.toData().id === itemId);
    expect(updated).toBeDefined();
    expect(updated!.toData().x).toBe(150);
    expect(updated!.toData().y).toBe(120);

    // MouseUp ends drag and pushes history
    tool.onMouseUp({ x: 150, y: 120 }, mouseEvent);
  });

  // ---- Delete/Backspace removes selected item -------------------------------

  it('Delete key on selected furniture removes it from plan', () => {
    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    // Select it
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).not.toBeNull();

    tool.onKeyDown({ key: 'Delete' } as KeyboardEvent);

    expect(plan.getFurniture()).toHaveLength(0);
    expect(tool.getSelectedId()).toBeNull();
  });

  it('Backspace key on selected wall removes it from plan', () => {
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });

    // Select the wall
    tool.onMouseDown({ x: 100, y: 2 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 2 }, mouseEvent);
    expect(tool.getSelectedType()).toBe('wall');

    tool.onKeyDown({ key: 'Backspace' } as KeyboardEvent);

    expect(plan.getWalls()).toHaveLength(0);
    expect(tool.getSelectedId()).toBeNull();
  });

  // ---- getPreview returns null -----------------------------------------------

  it('getPreview returns null (SelectTool has no preview)', () => {
    expect(tool.getPreview()).toBeNull();
  });

  // ---- deactivate clears selection ------------------------------------------

  it('deactivate clears selection', () => {
    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).not.toBeNull();

    tool.deactivate();

    expect(tool.getSelectedId()).toBeNull();
    expect(tool.getSelectedType()).toBeNull();
  });

  // ---- History pushed on drag completion ------------------------------------

  it('pushes history on drag completion', () => {
    // Push initial state so canUndo works
    history.push(plan.toData());

    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseMove({ x: 150, y: 120 }, mouseEvent);
    tool.onMouseUp({ x: 150, y: 120 }, mouseEvent);

    expect(history.canUndo).toBe(true);
  });

  // ---- Events emitted on delete ---------------------------------------------

  it('emits change event on delete', () => {
    const changeEvents: unknown[] = [];
    eventBus.on('change', (data) => changeEvents.push(data));

    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    tool.onKeyDown({ key: 'Delete' } as KeyboardEvent);

    // 1 from mouseUp (drag end) + 1 from delete
    expect(changeEvents).toHaveLength(2);
  });

  // ---- Resize via corner handle drag ----------------------------------------

  it('dragging a corner handle resizes furniture', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });
    const itemId = item.toData().id;

    // Select the item first
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(itemId);

    // Click on bottom-right corner handle (item center 100,100, half=20, so BR corner = 120,120)
    tool.onMouseDown({ x: 120, y: 120 }, mouseEvent);

    // Drag outward to enlarge
    tool.onMouseMove({ x: 140, y: 140 }, mouseEvent);
    tool.onMouseUp({ x: 140, y: 140 }, mouseEvent);

    const updated = plan.getFurniture().find(f => f.toData().id === itemId)!;
    expect(updated.toData().width).toBeGreaterThan(40);
    expect(updated.toData().height).toBeGreaterThan(40);
  });

  // ---- Rotation via rotation handle drag ------------------------------------

  it('dragging rotation handle rotates furniture', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });
    const itemId = item.toData().id;

    // Select the item first
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(itemId);

    // Click on rotation handle (above item: center 100,100 - halfH 20 - offset 20 = y=60)
    tool.onMouseDown({ x: 100, y: 60 }, mouseEvent);

    // Drag to the right to rotate
    tool.onMouseMove({ x: 130, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 130, y: 100 }, mouseEvent);

    const updated = plan.getFurniture().find(f => f.toData().id === itemId)!;
    expect(updated.toData().rotation).not.toBe(0);
  });

  it('rotation snaps to 15° increments', () => {
    const item = plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });
    const itemId = item.toData().id;

    // Select item
    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);

    // Click rotation handle
    tool.onMouseDown({ x: 100, y: 60 }, mouseEvent);

    // Drag to produce an angle that should snap to a 15° multiple
    // Dragging directly right from center (100,100) → angle = atan2(0, 30) + PI/2 = PI/2 (90°)
    tool.onMouseMove({ x: 130, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 130, y: 100 }, mouseEvent);

    const updated = plan.getFurniture().find(f => f.toData().id === itemId)!;
    const step = Math.PI / 12; // 15°
    const rotation = updated.toData().rotation;
    const snappedRemainder = rotation % step;
    // Allow small floating point error
    expect(Math.abs(snappedRemainder) < 0.0001 || Math.abs(snappedRemainder - step) < 0.0001).toBe(true);
  });

  // ---- Drag selected wall: position updated ---------------------------------

  it('drag selected wall moves both endpoints', () => {
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const wallId = wall.toData().id;

    // Click on wall to select it
    tool.onMouseDown({ x: 100, y: 2 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(wallId);
    expect(tool.getSelectedType()).toBe('wall');

    // Drag wall 50px down
    tool.onMouseMove({ x: 100, y: 52 }, mouseEvent);

    const movedWall = plan.getWalls().find(w => w.toData().id === wallId)!;
    const wd = movedWall.toData();
    expect(wd.y1).toBe(50);
    expect(wd.y2).toBe(50);
    expect(wd.x1).toBe(0);
    expect(wd.x2).toBe(200);

    tool.onMouseUp({ x: 100, y: 52 }, mouseEvent);
  });

  it('dragging a wall endpoint moves only that endpoint', () => {
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const wallId = wall.toData().id;

    // Select the wall
    tool.onMouseDown({ x: 100, y: 2 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 2 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(wallId);

    // Click on the second endpoint handle at (200, 0)
    tool.onMouseDown({ x: 200, y: 0 }, mouseEvent);

    // Drag endpoint to (200, 100)
    tool.onMouseMove({ x: 200, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 200, y: 100 }, mouseEvent);

    const moved = plan.getWalls().find(w => w.toData().id === wallId)!;
    const wd = moved.toData();
    // First endpoint unchanged
    expect(wd.x1).toBe(0);
    expect(wd.y1).toBe(0);
    // Second endpoint moved
    expect(wd.x2).toBe(200);
    expect(wd.y2).toBe(100);
  });

  // ---- Flip door direction with F key ---------------------------------------

  it('pressing F on a selected door flips its direction', () => {
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const opening = plan.addOpening({
      wallId: wall.toData().id,
      type: 'door',
      position: 0.5,
      width: 40,
      direction: 1,
    });
    const openingId = opening.toData().id;

    // Select the opening (world position is at wall midpoint: 100, 0)
    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 0 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(openingId);
    expect(tool.getSelectedType()).toBe('opening');

    // Press F to flip
    tool.onKeyDown({ key: 'f' } as KeyboardEvent);

    const updated = plan.getOpenings().find(o => o.toData().id === openingId)!;
    expect(updated.toData().direction).toBe(-1);

    // Press F again to flip back
    tool.onKeyDown({ key: 'f' } as KeyboardEvent);
    const flippedBack = plan.getOpenings().find(o => o.toData().id === openingId)!;
    expect(flippedBack.toData().direction).toBe(1);
  });

  // ---- Programmatic actions -------------------------------------------------

  it('deleteSelected() removes selected furniture programmatically', () => {
    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    tool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    expect(tool.getSelectedId()).not.toBeNull();

    tool.deleteSelected();

    expect(plan.getFurniture()).toHaveLength(0);
    expect(tool.getSelectedId()).toBeNull();
  });

  it('flipDoorDirection() flips a selected door programmatically', () => {
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    const opening = plan.addOpening({
      wallId: wall.toData().id,
      type: 'door',
      position: 0.5,
      width: 40,
      direction: 1,
    });
    const openingId = opening.toData().id;

    tool.onMouseDown({ x: 100, y: 0 }, mouseEvent);
    tool.onMouseUp({ x: 100, y: 0 }, mouseEvent);
    expect(tool.getSelectedId()).toBe(openingId);

    tool.flipDoorDirection();

    const updated = plan.getOpenings().find(o => o.toData().id === openingId)!;
    expect(updated.toData().direction).toBe(-1);
  });

  // ---- Disabled shortcuts ---------------------------------------------------

  it('does not delete when delete shortcut is disabled', () => {
    const disabledTool = new SelectTool(
      plan, hitTester, snapEngine, history, eventBus,
      resolveShortcuts({ delete: false }),
    );
    disabledTool.activate();

    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    disabledTool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    disabledTool.onMouseUp({ x: 100, y: 100 }, mouseEvent);
    disabledTool.onKeyDown({ key: 'Delete' } as KeyboardEvent);

    expect(plan.getFurniture()).toHaveLength(1);
  });

  it('uses custom shortcut binding when overridden', () => {
    const customTool = new SelectTool(
      plan, hitTester, snapEngine, history, eventBus,
      resolveShortcuts({ delete: { key: 'x' } }),
    );
    customTool.activate();

    plan.addFurniture({
      typeId: 'chair',
      x: 100, y: 100,
      rotation: 0,
      width: 40, height: 40,
    });

    customTool.onMouseDown({ x: 100, y: 100 }, mouseEvent);
    customTool.onMouseUp({ x: 100, y: 100 }, mouseEvent);

    // Default Delete key should NOT work
    customTool.onKeyDown({ key: 'Delete' } as KeyboardEvent);
    expect(plan.getFurniture()).toHaveLength(1);

    // Custom 'x' key should work
    customTool.onKeyDown({ key: 'x', ctrlKey: false, metaKey: false, shiftKey: false } as unknown as KeyboardEvent);
    expect(plan.getFurniture()).toHaveLength(0);
  });
});
