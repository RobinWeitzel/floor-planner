// ---------------------------------------------------------------------------
// Tests for SnapEngine — grid, endpoint, and wall snapping
// ---------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { SnapEngine } from './SnapEngine';
import { FloorPlan } from '../model/FloorPlan';

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function planWithWalls(): FloorPlan {
  const plan = FloorPlan.create();
  // Wall from (0, 0) to (100, 0), thickness 10
  plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
  // Wall from (100, 0) to (100, 80), thickness 10
  plan.addWall({ x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 });
  return plan;
}

// ---------------------------------------------------------------------------
// Grid snap
// ---------------------------------------------------------------------------

describe('SnapEngine — grid snap', () => {
  it('snaps a point to the nearest grid intersection', () => {
    const engine = new SnapEngine({ grid: true, endpoint: false, gridSize: 10 });
    const plan = FloorPlan.create();
    const result = engine.snap({ x: 13, y: 27 }, plan);
    expect(result.point.x).toBe(10);
    expect(result.point.y).toBe(30);
    expect(result.snappedTo).toBe('grid');
  });

  it('snaps to grid with different gridSize', () => {
    const engine = new SnapEngine({ grid: true, endpoint: false, gridSize: 25 });
    const plan = FloorPlan.create();
    const result = engine.snap({ x: 13, y: 37 }, plan);
    expect(result.point.x).toBe(25);
    expect(result.point.y).toBe(25);
  });
});

// ---------------------------------------------------------------------------
// Endpoint snap
// ---------------------------------------------------------------------------

describe('SnapEngine — endpoint snap', () => {
  it('snaps to a wall endpoint when within 15 unit radius', () => {
    const engine = new SnapEngine({ grid: true, endpoint: true, gridSize: 10 });
    const plan = planWithWalls();
    // Point (5, 5) is ~7.07 units from endpoint (0, 0) — within radius
    const result = engine.snap({ x: 5, y: 5 }, plan);
    expect(result.point.x).toBe(0);
    expect(result.point.y).toBe(0);
    expect(result.snappedTo).toBe('endpoint');
  });

  it('does not snap to an endpoint when far away (falls through to grid)', () => {
    const engine = new SnapEngine({ grid: true, endpoint: true, gridSize: 10 });
    const plan = planWithWalls();
    // Point (53, 47) is far from all endpoints
    const result = engine.snap({ x: 53, y: 47 }, plan);
    expect(result.point.x).toBe(50);
    expect(result.point.y).toBe(50);
    expect(result.snappedTo).toBe('grid');
  });
});

// ---------------------------------------------------------------------------
// Wall snap (for openings)
// ---------------------------------------------------------------------------

describe('SnapEngine — wall snap', () => {
  it('projects point onto nearest wall segment', () => {
    const engine = new SnapEngine();
    const plan = planWithWalls();
    // Point (50, 10) should project onto the first wall at (50, 0)
    const result = engine.snapToWall({ x: 50, y: 10 }, plan);
    expect(result).not.toBeNull();
    expect(result!.point.x).toBeCloseTo(50);
    expect(result!.point.y).toBeCloseTo(0);
    expect(result!.position).toBeCloseTo(0.5); // midpoint of wall
  });

  it('returns wallId and normalized position', () => {
    const engine = new SnapEngine();
    const plan = planWithWalls();
    const walls = plan.getWalls();
    const firstWallId = walls[0].toData().id;

    // Point near start of first wall
    const result = engine.snapToWall({ x: 25, y: 5 }, plan);
    expect(result).not.toBeNull();
    expect(result!.wallId).toBe(firstWallId);
    expect(result!.position).toBeCloseTo(0.25);
  });

  it('returns null when no walls exist', () => {
    const engine = new SnapEngine();
    const plan = FloorPlan.create();
    const result = engine.snapToWall({ x: 50, y: 50 }, plan);
    expect(result).toBeNull();
  });

  it('returns null when point is too far from any wall', () => {
    const engine = new SnapEngine();
    const plan = planWithWalls();
    // Point (50, 50) — 50 units from nearest wall, exceeds ~30 tolerance
    const result = engine.snapToWall({ x: 50, y: 50 }, plan);
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// Snap disabled
// ---------------------------------------------------------------------------

describe('SnapEngine — disabled', () => {
  it('returns original point when grid and endpoint are both disabled', () => {
    const engine = new SnapEngine({ grid: false, endpoint: false });
    const plan = planWithWalls();
    const result = engine.snap({ x: 13, y: 27 }, plan);
    expect(result.point.x).toBe(13);
    expect(result.point.y).toBe(27);
    expect(result.snappedTo).toBeUndefined();
  });
});

// ---------------------------------------------------------------------------
// Priority: endpoint overrides grid
// ---------------------------------------------------------------------------

describe('SnapEngine — priority', () => {
  it('endpoint snap overrides grid snap when endpoint is within radius', () => {
    const engine = new SnapEngine({ grid: true, endpoint: true, gridSize: 10 });
    const plan = planWithWalls();
    // Point (8, 3) — distance to (0,0) = sqrt(64+9) = ~8.54, within 15 radius
    // Grid snap would give (10, 0)
    // Endpoint snap should win with (0, 0)
    const result = engine.snap({ x: 8, y: 3 }, plan);
    expect(result.point.x).toBe(0);
    expect(result.point.y).toBe(0);
    expect(result.snappedTo).toBe('endpoint');
  });
});

// ---------------------------------------------------------------------------
// updateOptions
// ---------------------------------------------------------------------------

describe('SnapEngine — updateOptions', () => {
  it('allows runtime reconfiguration', () => {
    const engine = new SnapEngine({ grid: true, endpoint: false, gridSize: 10 });
    const plan = FloorPlan.create();

    let result = engine.snap({ x: 13, y: 27 }, plan);
    expect(result.point.x).toBe(10);

    engine.updateOptions({ gridSize: 5 });
    result = engine.snap({ x: 13, y: 27 }, plan);
    expect(result.point.x).toBe(15);
    expect(result.point.y).toBe(25);
  });
});
