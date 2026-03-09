// ---------------------------------------------------------------------------
// Tests for HitTester
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach } from 'vitest';
import { HitTester } from './HitTester';
import { FloorPlan } from '../model/FloorPlan';
import { FurnitureType } from '../model/FurnitureType';
import { resetIdCounter } from '../model/id';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetIdCounter();
});

/** Build a simple type registry from an array of FurnitureType configs. */
function makeRegistry(
  ...types: Array<{ id: string; label: string; shape: 'rectangle' | 'circle' | 'ellipse'; w: number; h: number }>
): Map<string, FurnitureType> {
  const map = new Map<string, FurnitureType>();
  for (const t of types) {
    map.set(
      t.id,
      new FurnitureType({
        id: t.id,
        label: t.label,
        shape: t.shape,
        defaultWidth: t.w,
        defaultHeight: t.h,
      }),
    );
  }
  return map;
}

// ---------------------------------------------------------------------------
// hitTestWall
// ---------------------------------------------------------------------------

describe('HitTester.hitTestWall', () => {
  it('returns the wall when point is within tolerance of a wall segment', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const registry = new Map<string, FurnitureType>();
    const ht = new HitTester(plan, registry);

    // Point at (50, 3) is 3 units from horizontal wall on y=0, within tolerance 5
    const hit = ht.hitTestWall({ x: 50, y: 3 }, 5);
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(wall.toData().id);
  });

  it('returns null when point is outside tolerance of all walls', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const ht = new HitTester(plan, new Map());

    // Point at (50, 20) is 20 units away, tolerance is 5
    const hit = ht.hitTestWall({ x: 50, y: 20 }, 5);
    expect(hit).toBeNull();
  });

  it('returns the closest wall when multiple walls are within tolerance', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const wall2 = plan.addWall({ x1: 0, y1: 2, x2: 100, y2: 2, thickness: 10 });
    const ht = new HitTester(plan, new Map());

    // Point at (50, 3): distance to wall1(y=0) is 3, distance to wall2(y=2) is 1
    const hit = ht.hitTestWall({ x: 50, y: 3 }, 5);
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(wall2.toData().id);
  });

  it('works with a diagonal wall', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 10, y2: 10, thickness: 10 });
    const ht = new HitTester(plan, new Map());

    // Point (0, 1) is close to diagonal wall start
    const hit = ht.hitTestWall({ x: 0, y: 1 }, 2);
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(wall.toData().id);
  });
});

// ---------------------------------------------------------------------------
// hitTestFurniture — rectangle shape
// ---------------------------------------------------------------------------

describe('HitTester.hitTestFurniture (rectangle)', () => {
  it('returns the furniture item when point is inside a rectangle', () => {
    const registry = makeRegistry({ id: 'desk', label: 'Desk', shape: 'rectangle', w: 100, h: 50 });
    const plan = FloorPlan.create();
    const item = plan.addFurniture({
      typeId: 'desk', x: 100, y: 100, rotation: 0, width: 100, height: 50,
    });
    const ht = new HitTester(plan, registry);

    // Center of the desk
    const hit = ht.hitTestFurniture({ x: 100, y: 100 });
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(item.toData().id);
  });

  it('returns null when point is outside the rectangle', () => {
    const registry = makeRegistry({ id: 'desk', label: 'Desk', shape: 'rectangle', w: 100, h: 50 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'desk', x: 100, y: 100, rotation: 0, width: 100, height: 50,
    });
    const ht = new HitTester(plan, registry);

    // Far outside the desk
    const hit = ht.hitTestFurniture({ x: 300, y: 300 });
    expect(hit).toBeNull();
  });

  it('handles rotated rectangle furniture', () => {
    const registry = makeRegistry({ id: 'desk', label: 'Desk', shape: 'rectangle', w: 100, h: 20 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'desk', x: 50, y: 50, rotation: Math.PI / 2, width: 100, height: 20,
    });
    const ht = new HitTester(plan, registry);

    // After 90-degree rotation of a 100x20 rect, it becomes effectively 20x100
    // Point (50, 90) should be inside (within 50 units of center along rotated length)
    const hit = ht.hitTestFurniture({ x: 50, y: 90 });
    expect(hit).not.toBeNull();

    // Point (80, 50) should be outside (more than 10 units from center in rotated width)
    const miss = ht.hitTestFurniture({ x: 80, y: 50 });
    expect(miss).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// hitTestFurniture — circle shape
// ---------------------------------------------------------------------------

describe('HitTester.hitTestFurniture (circle)', () => {
  it('returns the furniture item when point is inside the circle', () => {
    const registry = makeRegistry({ id: 'table', label: 'Round Table', shape: 'circle', w: 60, h: 60 });
    const plan = FloorPlan.create();
    const item = plan.addFurniture({
      typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 60,
    });
    const ht = new HitTester(plan, registry);

    // At center
    expect(ht.hitTestFurniture({ x: 100, y: 100 })).not.toBeNull();
    // Near edge (radius = min(60,60)/2 = 30)
    expect(ht.hitTestFurniture({ x: 128, y: 100 })).not.toBeNull();
  });

  it('returns null when point is outside the circle', () => {
    const registry = makeRegistry({ id: 'table', label: 'Round Table', shape: 'circle', w: 60, h: 60 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 60,
    });
    const ht = new HitTester(plan, registry);

    // Point 35 units away (radius = 30)
    expect(ht.hitTestFurniture({ x: 135, y: 100 })).toBeNull();
  });

  it('uses min(width, height)/2 as the radius for non-square items', () => {
    const registry = makeRegistry({ id: 'lamp', label: 'Lamp', shape: 'circle', w: 40, h: 60 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'lamp', x: 0, y: 0, rotation: 0, width: 40, height: 60,
    });
    const ht = new HitTester(plan, registry);

    // Radius should be min(40,60)/2 = 20
    // Point at (19, 0) should be inside
    expect(ht.hitTestFurniture({ x: 19, y: 0 })).not.toBeNull();
    // Point at (21, 0) should be outside
    expect(ht.hitTestFurniture({ x: 21, y: 0 })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// hitTestFurniture — ellipse shape
// ---------------------------------------------------------------------------

describe('HitTester.hitTestFurniture (ellipse)', () => {
  it('returns the furniture item when point is inside the ellipse', () => {
    const registry = makeRegistry({ id: 'rug', label: 'Rug', shape: 'ellipse', w: 100, h: 60 });
    const plan = FloorPlan.create();
    const item = plan.addFurniture({
      typeId: 'rug', x: 50, y: 50, rotation: 0, width: 100, height: 60,
    });
    const ht = new HitTester(plan, registry);

    // Center
    expect(ht.hitTestFurniture({ x: 50, y: 50 })).not.toBeNull();
    // On the semi-major axis edge (a=50): just inside
    expect(ht.hitTestFurniture({ x: 99, y: 50 })).not.toBeNull();
  });

  it('returns null when point is outside the ellipse', () => {
    const registry = makeRegistry({ id: 'rug', label: 'Rug', shape: 'ellipse', w: 100, h: 60 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'rug', x: 50, y: 50, rotation: 0, width: 100, height: 60,
    });
    const ht = new HitTester(plan, registry);

    // On the semi-major axis, just outside (x=101 => dx/a = 51/50 > 1)
    expect(ht.hitTestFurniture({ x: 101, y: 50 })).toBeNull();
  });

  it('correctly handles the ellipse equation for off-axis points', () => {
    // Ellipse centered at (0,0), width=20 (a=10), height=10 (b=5)
    // (x/10)^2 + (y/5)^2 <= 1
    const registry = makeRegistry({ id: 'e', label: 'Ellipse', shape: 'ellipse', w: 20, h: 10 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'e', x: 0, y: 0, rotation: 0, width: 20, height: 10,
    });
    const ht = new HitTester(plan, registry);

    // (6, 3): (6/10)^2 + (3/5)^2 = 0.36 + 0.36 = 0.72 <= 1 => inside
    expect(ht.hitTestFurniture({ x: 6, y: 3 })).not.toBeNull();
    // (8, 4): (8/10)^2 + (4/5)^2 = 0.64 + 0.64 = 1.28 > 1 => outside
    expect(ht.hitTestFurniture({ x: 8, y: 4 })).toBeNull();
  });

  it('handles rotated ellipse', () => {
    // Ellipse centered at (0,0), width=20 (a=10), height=10 (b=5), rotated 90 degrees
    // After rotation, semi-major axis is vertical
    const registry = makeRegistry({ id: 'e', label: 'Ellipse', shape: 'ellipse', w: 20, h: 10 });
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'e', x: 0, y: 0, rotation: Math.PI / 2, width: 20, height: 10,
    });
    const ht = new HitTester(plan, registry);

    // In local space after un-rotation, (0, 9) maps to (9, 0) which is inside (9/10)^2 = 0.81
    expect(ht.hitTestFurniture({ x: 0, y: 9 })).not.toBeNull();
    // (0, 11) maps to (11, 0) => (11/10)^2 = 1.21 > 1 => outside
    expect(ht.hitTestFurniture({ x: 0, y: 11 })).toBeNull();
    // (4, 0) maps to (0, -4) => (4/5)^2 = 0.64 => inside
    expect(ht.hitTestFurniture({ x: 4, y: 0 })).not.toBeNull();
    // (6, 0) maps to (0, -6) => (6/5)^2 = 1.44 > 1 => outside
    expect(ht.hitTestFurniture({ x: 6, y: 0 })).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// hitTestOpening
// ---------------------------------------------------------------------------

describe('HitTester.hitTestOpening', () => {
  it('returns the opening when point is within tolerance of its world position', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const opening = plan.addOpening({
      wallId: wall.toData().id, type: 'door', position: 0.5, width: 30,
    });
    const ht = new HitTester(plan, new Map());

    // Opening world position is (50, 0). Point (52, 1) is ~sqrt(5) away
    const hit = ht.hitTestOpening({ x: 52, y: 1 }, 5);
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(opening.toData().id);
  });

  it('returns null when point is outside tolerance', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    plan.addOpening({
      wallId: wall.toData().id, type: 'window', position: 0.5, width: 20,
    });
    const ht = new HitTester(plan, new Map());

    // Opening at (50, 0). Point (80, 0) is 30 units away
    const hit = ht.hitTestOpening({ x: 80, y: 0 }, 5);
    expect(hit).toBeNull();
  });

  it('returns the closest opening when multiple are within tolerance', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const wallId = wall.toData().id;
    plan.addOpening({ wallId, type: 'door', position: 0.5, width: 30 }); // at (50, 0)
    const opening2 = plan.addOpening({ wallId, type: 'window', position: 0.52, width: 20 }); // at (52, 0)
    const ht = new HitTester(plan, new Map());

    // Point (53, 0): 3 units from opening1(50,0), 1 unit from opening2(52,0)
    const hit = ht.hitTestOpening({ x: 53, y: 0 }, 5);
    expect(hit).not.toBeNull();
    expect(hit!.toData().id).toBe(opening2.toData().id);
  });
});

// ---------------------------------------------------------------------------
// hitTestAny — priority ordering
// ---------------------------------------------------------------------------

describe('HitTester.hitTestAny', () => {
  it('returns furniture first (highest priority) when overlapping', () => {
    const registry = makeRegistry({ id: 'box', label: 'Box', shape: 'rectangle', w: 200, h: 200 });
    const plan = FloorPlan.create();
    // Wall from (0,0) to (200,0)
    plan.addWall({ x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 });
    // Furniture centered at (100, 0) covering a large area
    const item = plan.addFurniture({
      typeId: 'box', x: 100, y: 0, rotation: 0, width: 200, height: 200,
    });
    const ht = new HitTester(plan, registry);

    const result = ht.hitTestAny({ x: 100, y: 0 });
    expect(result).not.toBeNull();
    expect(result!.type).toBe('furniture');
    expect(result!.item.toData().id).toBe(item.toData().id);
  });

  it('returns opening second priority when no furniture hit', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const opening = plan.addOpening({
      wallId: wall.toData().id, type: 'door', position: 0.5, width: 30,
    });
    const ht = new HitTester(plan, new Map());

    // Opening at (50, 0); point at (50, 0) is on both wall and opening
    const result = ht.hitTestAny({ x: 50, y: 0 });
    expect(result).not.toBeNull();
    expect(result!.type).toBe('opening');
    expect(result!.item.toData().id).toBe(opening.toData().id);
  });

  it('returns wall as lowest priority when nothing else is hit', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const ht = new HitTester(plan, new Map());

    // Point (50, 2) is near the wall only
    const result = ht.hitTestAny({ x: 50, y: 2 });
    expect(result).not.toBeNull();
    expect(result!.type).toBe('wall');
    expect(result!.item.toData().id).toBe(wall.toData().id);
  });

  it('returns null when nothing is hit', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const ht = new HitTester(plan, new Map());

    const result = ht.hitTestAny({ x: 50, y: 100 });
    expect(result).toBeNull();
  });

  it('reflects model changes without recreation (plan reference)', () => {
    const registry = makeRegistry({ id: 'chair', label: 'Chair', shape: 'rectangle', w: 40, h: 40 });
    const plan = FloorPlan.create();
    const ht = new HitTester(plan, registry);

    // Initially nothing to hit
    expect(ht.hitTestAny({ x: 50, y: 50 })).toBeNull();

    // Add furniture after HitTester creation
    plan.addFurniture({
      typeId: 'chair', x: 50, y: 50, rotation: 0, width: 40, height: 40,
    });

    // Now should hit the newly added furniture
    const result = ht.hitTestAny({ x: 50, y: 50 });
    expect(result).not.toBeNull();
    expect(result!.type).toBe('furniture');
  });
});
