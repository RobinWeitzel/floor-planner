import { describe, it, expect, beforeEach } from 'vitest';
import { FloorPlan } from './FloorPlan';
import { resetIdCounter } from './id';
import type {
  WallData,
  OpeningData,
  FurnitureItemData,
} from '../api/types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetIdCounter();
});

function makeWallData(overrides: Partial<WallData> = {}): Omit<WallData, 'id'> {
  return {
    x1: 0,
    y1: 0,
    x2: 100,
    y2: 0,
    thickness: 10,
    ...overrides,
  };
}

function makeOpeningData(
  wallId: string,
  overrides: Partial<OpeningData> = {},
): Omit<OpeningData, 'id'> {
  return {
    wallId,
    type: 'door',
    position: 0.5,
    width: 30,
    ...overrides,
  };
}

function makeFurnitureData(
  overrides: Partial<FurnitureItemData> = {},
): Omit<FurnitureItemData, 'id'> {
  return {
    typeId: 'chair',
    x: 50,
    y: 50,
    rotation: 0,
    width: 40,
    height: 40,
    ...overrides,
  };
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('FloorPlan', () => {
  // ---- Creation ----------------------------------------------------------

  it('FloorPlan.create() returns empty plan with version 1', () => {
    const plan = FloorPlan.create();
    expect(plan.getWalls()).toEqual([]);
    expect(plan.getOpenings()).toEqual([]);
    expect(plan.getFurniture()).toEqual([]);

    const data = plan.toData();
    expect(data.version).toBe(1);
    expect(data.walls).toEqual([]);
    expect(data.openings).toEqual([]);
    expect(data.furniture).toEqual([]);
  });

  // ---- Walls -------------------------------------------------------------

  describe('walls', () => {
    it('plan.addWall(data) adds wall; plan.getWalls() returns it', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall(makeWallData());

      expect(wall.toData().id).toBeDefined();
      expect(wall.toData().x1).toBe(0);
      expect(wall.toData().x2).toBe(100);

      const walls = plan.getWalls();
      expect(walls).toHaveLength(1);
      expect(walls[0].toData().id).toBe(wall.toData().id);
    });

    it('plan.removeWall(id) removes wall and any openings on that wall', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall(makeWallData());
      const wallId = wall.toData().id;

      // Add an opening on that wall
      plan.addOpening(makeOpeningData(wallId));

      expect(plan.getWalls()).toHaveLength(1);
      expect(plan.getOpenings()).toHaveLength(1);

      plan.removeWall(wallId);

      expect(plan.getWalls()).toHaveLength(0);
      // Opening should also be removed
      expect(plan.getOpenings()).toHaveLength(0);
    });
  });

  // ---- Openings ----------------------------------------------------------

  describe('openings', () => {
    it('plan.addOpening(data) adds opening linked to wall', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall(makeWallData());
      const wallId = wall.toData().id;

      const opening = plan.addOpening(makeOpeningData(wallId));
      const openingData = opening.toData();

      expect(openingData.id).toBeDefined();
      expect(openingData.wallId).toBe(wallId);
      expect(openingData.type).toBe('door');
      expect(openingData.position).toBe(0.5);

      expect(plan.getOpenings()).toHaveLength(1);
    });

    it('plan.removeOpening(id) removes opening', () => {
      const plan = FloorPlan.create();
      const wall = plan.addWall(makeWallData());
      const opening = plan.addOpening(makeOpeningData(wall.toData().id));

      expect(plan.getOpenings()).toHaveLength(1);
      plan.removeOpening(opening.toData().id);
      expect(plan.getOpenings()).toHaveLength(0);
    });
  });

  // ---- Furniture ---------------------------------------------------------

  describe('furniture', () => {
    it('plan.addFurniture(data) adds furniture', () => {
      const plan = FloorPlan.create();
      const item = plan.addFurniture(makeFurnitureData());
      const itemData = item.toData();

      expect(itemData.id).toBeDefined();
      expect(itemData.typeId).toBe('chair');
      expect(itemData.x).toBe(50);
      expect(itemData.y).toBe(50);

      expect(plan.getFurniture()).toHaveLength(1);
    });

    it('plan.removeFurniture(id) removes furniture', () => {
      const plan = FloorPlan.create();
      const item = plan.addFurniture(makeFurnitureData());

      expect(plan.getFurniture()).toHaveLength(1);
      plan.removeFurniture(item.toData().id);
      expect(plan.getFurniture()).toHaveLength(0);
    });

    it('plan.updateFurniture(id, partial) merges partial updates', () => {
      const plan = FloorPlan.create();
      const item = plan.addFurniture(makeFurnitureData());
      const id = item.toData().id;

      plan.updateFurniture(id, { x: 200, rotation: 90 });

      const updated = plan.getFurniture().find(
        (f) => f.toData().id === id,
      );
      expect(updated).toBeDefined();
      const data = updated!.toData();
      expect(data.x).toBe(200);
      expect(data.rotation).toBe(90);
      // Unchanged fields should remain
      expect(data.y).toBe(50);
      expect(data.width).toBe(40);
    });

    it('plan.updateFurniture preserves name field', () => {
      const plan = FloorPlan.create();
      const item = plan.addFurniture(makeFurnitureData({ name: 'My Chair' }));
      const id = item.toData().id;

      expect(item.toData().name).toBe('My Chair');

      plan.updateFurniture(id, { x: 200 });

      const updated = plan.getFurniture().find(
        (f) => f.toData().id === id,
      );
      expect(updated!.toData().name).toBe('My Chair');
    });
  });

  // ---- Clone -------------------------------------------------------------

  it('plan.clone() returns deep copy (mutations do not affect original)', () => {
    const plan = FloorPlan.create();
    plan.addWall(makeWallData());
    plan.addFurniture(makeFurnitureData());

    const cloned = plan.clone();

    // Clone has same data
    expect(cloned.getWalls()).toHaveLength(1);
    expect(cloned.getFurniture()).toHaveLength(1);

    // Mutate clone
    cloned.addWall(makeWallData({ x2: 200 }));
    expect(cloned.getWalls()).toHaveLength(2);

    // Original is unaffected
    expect(plan.getWalls()).toHaveLength(1);
  });

  // ---- Serialization roundtrip -------------------------------------------

  it('toData / fromData roundtrip preserves all data', () => {
    const plan = FloorPlan.create();
    const wall = plan.addWall(makeWallData());
    plan.addOpening(makeOpeningData(wall.toData().id));
    plan.addFurniture(makeFurnitureData());

    const data = plan.toData();
    const restored = FloorPlan.fromData(data);

    expect(restored.getWalls()).toHaveLength(1);
    expect(restored.getOpenings()).toHaveLength(1);
    expect(restored.getFurniture()).toHaveLength(1);
    expect(restored.toData()).toEqual(data);
  });
});
