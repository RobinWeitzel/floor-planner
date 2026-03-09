// ---------------------------------------------------------------------------
// Tests for FurnitureTool — place furniture items on the floor plan
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach } from 'vitest';
import { FurnitureTool } from './FurnitureTool';
import { FloorPlan } from '../model/FloorPlan';
import { SnapEngine } from './SnapEngine';
import { History } from './History';
import { EventBus } from '../interaction/EventBus';
import { FurnitureType } from '../model/FurnitureType';
import { resetIdCounter } from '../model/id';
import type { FloorPlanData, FloorPlannerEventMap } from '../api/types';

describe('FurnitureTool', () => {
  let plan: FloorPlan;
  let snapEngine: SnapEngine;
  let history: History<FloorPlanData>;
  let eventBus: EventBus<FloorPlannerEventMap>;
  let typeRegistry: Map<string, FurnitureType>;
  let tool: FurnitureTool;
  const mouseEvent = {} as MouseEvent;

  beforeEach(() => {
    resetIdCounter();
    plan = FloorPlan.create();
    snapEngine = new SnapEngine({ grid: true, endpoint: false, gridSize: 10 });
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
    typeRegistry.set('table', new FurnitureType({
      id: 'table',
      label: 'Table',
      shape: 'rectangle',
      defaultWidth: 120,
      defaultHeight: 80,
    }));
    tool = new FurnitureTool(plan, snapEngine, history, eventBus, typeRegistry);
  });

  // ---- Name -----------------------------------------------------------------

  it('has name "furniture"', () => {
    expect(tool.name).toBe('furniture');
  });

  // ---- Activated with typeId option -----------------------------------------

  it('activated with typeId option stores it', () => {
    tool.activate({ typeId: 'chair' });
    // We can verify by checking getPreview after mouse move
    tool.onMouseMove({ x: 50, y: 50 }, mouseEvent);
    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    expect(preview!.type).toBe('shape');
    const data = preview!.data as { typeId: string };
    expect(data.typeId).toBe('chair');
  });

  // ---- Click places furniture -----------------------------------------------

  it('click places furniture of that type at snapped position with default dimensions', () => {
    tool.activate({ typeId: 'chair' });
    tool.onMouseDown({ x: 53, y: 47 }, mouseEvent);

    const furniture = plan.getFurniture();
    expect(furniture).toHaveLength(1);
    const data = furniture[0].toData();
    expect(data.typeId).toBe('chair');
    // Snapped: (53, 47) → (50, 50)
    expect(data.x).toBe(50);
    expect(data.y).toBe(50);
    expect(data.width).toBe(40);
    expect(data.height).toBe(40);
    expect(data.rotation).toBe(0);
  });

  // ---- Emits events after placement ----------------------------------------

  it('emits tool:complete and change events after placement', () => {
    const toolCompleteEvents: unknown[] = [];
    const changeEvents: unknown[] = [];
    eventBus.on('tool:complete', (data) => toolCompleteEvents.push(data));
    eventBus.on('change', (data) => changeEvents.push(data));

    tool.activate({ typeId: 'chair' });
    tool.onMouseDown({ x: 50, y: 50 }, mouseEvent);

    expect(toolCompleteEvents).toHaveLength(1);
    expect(changeEvents).toHaveLength(1);
  });

  // ---- getPreview returns ghost shape when active with typeId ----------------

  it('getPreview returns ghost shape at cursor position while active with typeId', () => {
    tool.activate({ typeId: 'table' });
    tool.onMouseMove({ x: 100, y: 200 }, mouseEvent);

    const preview = tool.getPreview();
    expect(preview).not.toBeNull();
    expect(preview!.type).toBe('shape');
    const data = preview!.data as {
      typeId: string;
      x: number;
      y: number;
      width: number;
      height: number;
    };
    expect(data.typeId).toBe('table');
    expect(data.x).toBe(100);
    expect(data.y).toBe(200);
    expect(data.width).toBe(120);
    expect(data.height).toBe(80);
  });

  // ---- getPreview returns null when no typeId set ---------------------------

  it('getPreview returns null when no typeId set', () => {
    tool.activate();
    expect(tool.getPreview()).toBeNull();
  });

  it('getPreview returns null when no mouse position yet', () => {
    tool.activate({ typeId: 'chair' });
    expect(tool.getPreview()).toBeNull();
  });

  // ---- History snapshot pushed after placement ------------------------------

  it('pushes history snapshot after placement', () => {
    history.push(plan.toData()); // initial state
    tool.activate({ typeId: 'chair' });
    tool.onMouseDown({ x: 50, y: 50 }, mouseEvent);

    expect(history.canUndo).toBe(true);
  });

  // ---- No placement without typeId ------------------------------------------

  it('click does nothing when no typeId set', () => {
    tool.activate();
    tool.onMouseDown({ x: 50, y: 50 }, mouseEvent);

    expect(plan.getFurniture()).toHaveLength(0);
  });
});
