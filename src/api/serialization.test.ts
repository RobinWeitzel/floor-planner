// ---------------------------------------------------------------------------
// Serialization / Deserialization tests
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach } from 'vitest';
import { serialize, deserialize } from './serialization';
import { FloorPlan } from '../model/FloorPlan';
import { resetIdCounter } from '../model/id';
import type { FloorPlanData } from './types';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

beforeEach(() => {
  resetIdCounter();
});

/** Build a plan with one wall, one opening, and one furniture item. */
function buildPopulatedPlan(): FloorPlan {
  const plan = FloorPlan.create();
  const wall = plan.addWall({
    x1: 0,
    y1: 0,
    x2: 200,
    y2: 0,
    thickness: 12,
  });
  plan.addOpening({
    wallId: wall.toData().id,
    type: 'door',
    position: 0.5,
    width: 36,
  });
  plan.addFurniture({
    typeId: 'table',
    x: 100,
    y: 100,
    rotation: 45,
    width: 80,
    height: 60,
  });
  return plan;
}

// ---------------------------------------------------------------------------
// Tests
// ---------------------------------------------------------------------------

describe('serialization', () => {
  it('serialize(plan) returns valid FloorPlanData JSON-compatible object', () => {
    const plan = buildPopulatedPlan();
    const data = serialize(plan);

    // Must have the required top-level keys
    expect(data).toHaveProperty('version');
    expect(data).toHaveProperty('walls');
    expect(data).toHaveProperty('openings');
    expect(data).toHaveProperty('furniture');

    // Must be JSON-serializable (no class instances, functions, etc.)
    const json = JSON.stringify(data);
    const parsed = JSON.parse(json);
    expect(parsed).toEqual(data);

    // Check types
    expect(typeof data.version).toBe('number');
    expect(Array.isArray(data.walls)).toBe(true);
    expect(Array.isArray(data.openings)).toBe(true);
    expect(Array.isArray(data.furniture)).toBe(true);
  });

  it('deserialize(data) reconstructs a FloorPlan with matching walls/openings/furniture', () => {
    const original = buildPopulatedPlan();
    const data = serialize(original);
    const restored = deserialize(data);

    // Same number of entities
    expect(restored.getWalls()).toHaveLength(1);
    expect(restored.getOpenings()).toHaveLength(1);
    expect(restored.getFurniture()).toHaveLength(1);

    // Data matches
    expect(restored.getWalls()[0].toData()).toEqual(
      original.getWalls()[0].toData(),
    );
    expect(restored.getOpenings()[0].toData()).toEqual(
      original.getOpenings()[0].toData(),
    );
    expect(restored.getFurniture()[0].toData()).toEqual(
      original.getFurniture()[0].toData(),
    );
  });

  it('round-trip: deserialize(serialize(plan)) equals original', () => {
    const original = buildPopulatedPlan();
    const roundTripped = deserialize(serialize(original));

    expect(roundTripped.toData()).toEqual(original.toData());
  });

  it('deserialize with invalid/missing version throws descriptive error', () => {
    // Missing version entirely
    expect(() =>
      deserialize({} as unknown as FloorPlanData),
    ).toThrowError(/version/i);

    // Wrong type for version
    expect(() =>
      deserialize({ version: 'abc' } as unknown as FloorPlanData),
    ).toThrowError(/version/i);

    // Unsupported future version
    expect(() =>
      deserialize({
        version: 999,
        walls: [],
        openings: [],
        furniture: [],
      }),
    ).toThrowError(/version/i);
  });

  it('metadata survives round-trip', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 50, y2: 0, thickness: 8 });

    const data = serialize(plan);
    data.metadata = { author: 'test-user', createdAt: '2025-01-01' };

    const restored = deserialize(data);
    const restoredData = serialize(restored);

    expect(restoredData.metadata).toEqual({
      author: 'test-user',
      createdAt: '2025-01-01',
    });
  });

  it('furniture name survives round-trip', () => {
    const plan = FloorPlan.create();
    plan.addFurniture({
      typeId: 'table',
      x: 100,
      y: 100,
      rotation: 0,
      width: 80,
      height: 60,
      name: 'Kitchen Table',
    });

    const data = serialize(plan);
    const restored = deserialize(data);

    expect(restored.getFurniture()[0].toData().name).toBe('Kitchen Table');
  });
});
