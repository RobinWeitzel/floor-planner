// ---------------------------------------------------------------------------
// Tests for geometry utility functions
// ---------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  distanceToSegment,
  pointInRect,
  pointInCircle,
  pointInRotatedRect,
  segmentsIntersect,
  nearestPointOnSegment,
  normalizeAngle,
} from './geometry';

// ---------------------------------------------------------------------------
// distanceToSegment
// ---------------------------------------------------------------------------

describe('distanceToSegment', () => {
  it('returns 0 when point lies on the segment', () => {
    expect(distanceToSegment({ x: 5, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(0);
  });

  it('returns perpendicular distance when projection is inside the segment', () => {
    // Point (5, 3) perpendicular distance to segment (0,0)-(10,0) is 3
    expect(distanceToSegment({ x: 5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(3);
  });

  it('returns distance to nearest endpoint when projection is outside the segment', () => {
    // Point (15, 0) is 5 units from the endpoint (10, 0)
    expect(distanceToSegment({ x: 15, y: 0 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(5);
    // Point (-3, 4) is 5 units from (0,0) (3-4-5 triangle)
    expect(distanceToSegment({ x: -3, y: 4 }, { x: 0, y: 0 }, { x: 10, y: 0 })).toBeCloseTo(5);
  });

  it('handles a zero-length segment (returns distance to point)', () => {
    expect(distanceToSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 })).toBeCloseTo(5);
  });

  it('works with diagonal segments', () => {
    // Segment from (0,0) to (10,10). Point (0,10) is at perpendicular distance 5*sqrt(2)
    const d = distanceToSegment({ x: 0, y: 10 }, { x: 0, y: 0 }, { x: 10, y: 10 });
    expect(d).toBeCloseTo(Math.sqrt(50)); // 5*sqrt(2) ~ 7.071
  });
});

// ---------------------------------------------------------------------------
// pointInRect
// ---------------------------------------------------------------------------

describe('pointInRect', () => {
  const rect = { x: 10, y: 20, width: 100, height: 50 };

  it('returns true for point inside the rect', () => {
    expect(pointInRect({ x: 50, y: 40 }, rect)).toBe(true);
  });

  it('returns true for point on the boundary (edge case)', () => {
    expect(pointInRect({ x: 10, y: 20 }, rect)).toBe(true); // top-left corner
    expect(pointInRect({ x: 110, y: 70 }, rect)).toBe(true); // bottom-right corner
  });

  it('returns false for point outside the rect', () => {
    expect(pointInRect({ x: 5, y: 40 }, rect)).toBe(false); // left
    expect(pointInRect({ x: 50, y: 80 }, rect)).toBe(false); // below
    expect(pointInRect({ x: 150, y: 40 }, rect)).toBe(false); // right
    expect(pointInRect({ x: 50, y: 10 }, rect)).toBe(false); // above
  });
});

// ---------------------------------------------------------------------------
// pointInCircle
// ---------------------------------------------------------------------------

describe('pointInCircle', () => {
  it('returns true for point at the center', () => {
    expect(pointInCircle({ x: 5, y: 5 }, { x: 5, y: 5 }, 10)).toBe(true);
  });

  it('returns true for point on the boundary', () => {
    expect(pointInCircle({ x: 15, y: 5 }, { x: 5, y: 5 }, 10)).toBe(true);
  });

  it('returns false for point outside the circle', () => {
    expect(pointInCircle({ x: 16, y: 5 }, { x: 5, y: 5 }, 10)).toBe(false);
  });

  it('returns true for point inside the circle (not center)', () => {
    expect(pointInCircle({ x: 8, y: 8 }, { x: 5, y: 5 }, 10)).toBe(true);
  });
});

// ---------------------------------------------------------------------------
// pointInRotatedRect
// ---------------------------------------------------------------------------

describe('pointInRotatedRect', () => {
  it('returns true for point inside un-rotated rect', () => {
    // Rect centered at (50,50), 20x10, rotation 0
    expect(pointInRotatedRect({ x: 55, y: 52 }, { x: 50, y: 50 }, 20, 10, 0)).toBe(true);
  });

  it('returns false for point outside un-rotated rect', () => {
    expect(pointInRotatedRect({ x: 70, y: 50 }, { x: 50, y: 50 }, 20, 10, 0)).toBe(false);
  });

  it('correctly handles 90-degree rotation', () => {
    // Rect centered at (50,50), 20x10, rotated 90 degrees (PI/2)
    // After rotation, effective dimensions become 10 wide x 20 tall
    // Point (55, 50) should be inside (it's within 5 units in the rotated local x = original y)
    expect(pointInRotatedRect({ x: 55, y: 50 }, { x: 50, y: 50 }, 20, 10, Math.PI / 2)).toBe(true);
    // Point (50, 60) should be inside (within 10 units vertically in the rotated local y)
    expect(pointInRotatedRect({ x: 50, y: 60 }, { x: 50, y: 50 }, 20, 10, Math.PI / 2)).toBe(true);
    // Point (50, 62) should be outside (more than 10 units in the rotated local y direction)
    expect(pointInRotatedRect({ x: 50, y: 62 }, { x: 50, y: 50 }, 20, 10, Math.PI / 2)).toBe(false);
  });

  it('correctly handles 45-degree rotation', () => {
    // Rect centered at (0,0), 10x10, rotated 45 degrees
    // The corner of the un-rotated rect is at (5, 5), distance ~7.07
    // After 45-degree rotation, corners are at (0, ~7.07), (~7.07, 0), etc.
    // Point (3, 3) should be inside
    expect(pointInRotatedRect({ x: 3, y: 3 }, { x: 0, y: 0 }, 10, 10, Math.PI / 4)).toBe(true);
    // Point (6, 6) should be outside (it's outside the rotated square)
    expect(pointInRotatedRect({ x: 6, y: 6 }, { x: 0, y: 0 }, 10, 10, Math.PI / 4)).toBe(false);
  });
});

// ---------------------------------------------------------------------------
// segmentsIntersect
// ---------------------------------------------------------------------------

describe('segmentsIntersect', () => {
  it('returns intersection point for two crossing segments', () => {
    // Horizontal (0,0)-(10,0) and vertical (5,-5)-(5,5)
    const result = segmentsIntersect(
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 5, y: -5 }, { x: 5, y: 5 },
    );
    expect(result).not.toBeNull();
    expect(result!.x).toBeCloseTo(5);
    expect(result!.y).toBeCloseTo(0);
  });

  it('returns null for parallel non-overlapping segments', () => {
    const result = segmentsIntersect(
      { x: 0, y: 0 }, { x: 10, y: 0 },
      { x: 0, y: 5 }, { x: 10, y: 5 },
    );
    expect(result).toBeNull();
  });

  it('returns null when segments do not reach each other', () => {
    // Both segments are collinear but don't overlap
    const result = segmentsIntersect(
      { x: 0, y: 0 }, { x: 5, y: 0 },
      { x: 5, y: 5 }, { x: 5, y: 10 },
    );
    expect(result).toBeNull();
  });

  it('returns intersection for diagonal crossing segments', () => {
    // X-shaped cross at (0.5, 0.5)
    const result = segmentsIntersect(
      { x: 0, y: 0 }, { x: 1, y: 1 },
      { x: 0, y: 1 }, { x: 1, y: 0 },
    );
    expect(result).not.toBeNull();
    expect(result!.x).toBeCloseTo(0.5);
    expect(result!.y).toBeCloseTo(0.5);
  });

  it('returns null for segments that would intersect if extended', () => {
    // Two segments that point at each other but don't reach
    const result = segmentsIntersect(
      { x: 0, y: 0 }, { x: 3, y: 0 },
      { x: 5, y: -2 }, { x: 5, y: -1 },
    );
    expect(result).toBeNull();
  });
});

// ---------------------------------------------------------------------------
// nearestPointOnSegment
// ---------------------------------------------------------------------------

describe('nearestPointOnSegment', () => {
  it('returns the projected point when inside the segment', () => {
    const result = nearestPointOnSegment({ x: 5, y: 7 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(result.x).toBeCloseTo(5);
    expect(result.y).toBeCloseTo(0);
  });

  it('returns the start endpoint when projection is before the segment', () => {
    const result = nearestPointOnSegment({ x: -5, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(result.x).toBeCloseTo(0);
    expect(result.y).toBeCloseTo(0);
  });

  it('returns the end endpoint when projection is past the segment', () => {
    const result = nearestPointOnSegment({ x: 15, y: 3 }, { x: 0, y: 0 }, { x: 10, y: 0 });
    expect(result.x).toBeCloseTo(10);
    expect(result.y).toBeCloseTo(0);
  });

  it('returns the segment point for zero-length segment', () => {
    const result = nearestPointOnSegment({ x: 3, y: 4 }, { x: 0, y: 0 }, { x: 0, y: 0 });
    expect(result.x).toBeCloseTo(0);
    expect(result.y).toBeCloseTo(0);
  });
});

// ---------------------------------------------------------------------------
// normalizeAngle
// ---------------------------------------------------------------------------

describe('normalizeAngle', () => {
  it('returns 0 for input 0', () => {
    expect(normalizeAngle(0)).toBeCloseTo(0);
  });

  it('returns the same value for angle already in [0, 2*PI)', () => {
    expect(normalizeAngle(Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(1.5)).toBeCloseTo(1.5);
  });

  it('normalizes negative angles', () => {
    expect(normalizeAngle(-Math.PI / 2)).toBeCloseTo(3 * Math.PI / 2);
    expect(normalizeAngle(-Math.PI)).toBeCloseTo(Math.PI);
  });

  it('normalizes angles >= 2*PI', () => {
    expect(normalizeAngle(2 * Math.PI)).toBeCloseTo(0);
    expect(normalizeAngle(3 * Math.PI)).toBeCloseTo(Math.PI);
    expect(normalizeAngle(4 * Math.PI)).toBeCloseTo(0);
  });

  it('normalizes large negative angles', () => {
    expect(normalizeAngle(-4 * Math.PI - Math.PI / 2)).toBeCloseTo(3 * Math.PI / 2);
  });
});
