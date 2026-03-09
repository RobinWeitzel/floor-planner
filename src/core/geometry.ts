// ---------------------------------------------------------------------------
// Geometry utility functions — pure math, no dependencies
// ---------------------------------------------------------------------------

import type { Point, Rect } from '../api/types';

const TWO_PI = 2 * Math.PI;

// ---------------------------------------------------------------------------
// nearestPointOnSegment
// ---------------------------------------------------------------------------

/**
 * Return the closest point on the segment [segStart, segEnd] to the given
 * point. If the segment has zero length, returns segStart.
 */
export function nearestPointOnSegment(
  point: Point,
  segStart: Point,
  segEnd: Point,
): Point {
  const dx = segEnd.x - segStart.x;
  const dy = segEnd.y - segStart.y;
  const lenSq = dx * dx + dy * dy;

  if (lenSq === 0) {
    return { x: segStart.x, y: segStart.y };
  }

  // Parameter t of the projection onto the infinite line
  let t = ((point.x - segStart.x) * dx + (point.y - segStart.y) * dy) / lenSq;
  // Clamp to [0, 1] to stay on the segment
  t = Math.max(0, Math.min(1, t));

  return {
    x: segStart.x + t * dx,
    y: segStart.y + t * dy,
  };
}

// ---------------------------------------------------------------------------
// distanceToSegment
// ---------------------------------------------------------------------------

/**
 * Shortest Euclidean distance from `point` to the line segment
 * [segStart, segEnd].
 */
export function distanceToSegment(
  point: Point,
  segStart: Point,
  segEnd: Point,
): number {
  const nearest = nearestPointOnSegment(point, segStart, segEnd);
  const dx = point.x - nearest.x;
  const dy = point.y - nearest.y;
  return Math.sqrt(dx * dx + dy * dy);
}

// ---------------------------------------------------------------------------
// pointInRect
// ---------------------------------------------------------------------------

/**
 * Return `true` if `point` lies inside (or on the boundary of) the
 * axis-aligned rectangle described by `rect`.
 */
export function pointInRect(point: Point, rect: Rect): boolean {
  return (
    point.x >= rect.x &&
    point.x <= rect.x + rect.width &&
    point.y >= rect.y &&
    point.y <= rect.y + rect.height
  );
}

// ---------------------------------------------------------------------------
// pointInCircle
// ---------------------------------------------------------------------------

/**
 * Return `true` if `point` lies inside (or on the boundary of) the circle
 * with the given `center` and `radius`.
 */
export function pointInCircle(
  point: Point,
  center: Point,
  radius: number,
): boolean {
  const dx = point.x - center.x;
  const dy = point.y - center.y;
  return dx * dx + dy * dy <= radius * radius;
}

// ---------------------------------------------------------------------------
// pointInRotatedRect
// ---------------------------------------------------------------------------

/**
 * Check if a point lies inside a rectangle that is centered at `center`
 * with the given `width`, `height`, and `rotation` (radians, clockwise).
 *
 * The approach rotates the point into the rectangle's local coordinate
 * system and then performs a simple axis-aligned check.
 */
export function pointInRotatedRect(
  point: Point,
  center: Point,
  width: number,
  height: number,
  rotation: number,
): boolean {
  // Translate point so that rect center is origin
  const dx = point.x - center.x;
  const dy = point.y - center.y;

  // Rotate point by -rotation to align with the rect's local axes
  const cos = Math.cos(-rotation);
  const sin = Math.sin(-rotation);
  const localX = dx * cos - dy * sin;
  const localY = dx * sin + dy * cos;

  // Check axis-aligned containment
  return (
    Math.abs(localX) <= width / 2 &&
    Math.abs(localY) <= height / 2
  );
}

// ---------------------------------------------------------------------------
// segmentsIntersect
// ---------------------------------------------------------------------------

/**
 * If segments [a1, a2] and [b1, b2] intersect, return the intersection
 * point. Otherwise return `null`.
 *
 * Uses the parametric form of line-line intersection, clamping both
 * parameters to [0, 1] to ensure the point lies on both segments.
 */
export function segmentsIntersect(
  a1: Point,
  a2: Point,
  b1: Point,
  b2: Point,
): Point | null {
  const dax = a2.x - a1.x;
  const day = a2.y - a1.y;
  const dbx = b2.x - b1.x;
  const dby = b2.y - b1.y;

  const denom = dax * dby - day * dbx;

  // Parallel or collinear
  if (Math.abs(denom) < 1e-10) {
    return null;
  }

  const t = ((b1.x - a1.x) * dby - (b1.y - a1.y) * dbx) / denom;
  const u = ((b1.x - a1.x) * day - (b1.y - a1.y) * dax) / denom;

  if (t < 0 || t > 1 || u < 0 || u > 1) {
    return null;
  }

  return {
    x: a1.x + t * dax,
    y: a1.y + t * day,
  };
}

// ---------------------------------------------------------------------------
// normalizeAngle
// ---------------------------------------------------------------------------

/**
 * Normalize an angle in radians to the range [0, 2*PI).
 */
export function normalizeAngle(radians: number): number {
  const result = radians % TWO_PI;
  return result < 0 ? result + TWO_PI : result;
}
