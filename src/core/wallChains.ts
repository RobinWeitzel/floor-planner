import type { Point } from '../api/types';

export interface WallSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
}

export interface WallChain {
  points: Point[];
  thickness: number;
  closed: boolean;
}

/** Round coordinate to avoid float-precision mismatches in adjacency keys. */
function ptKey(x: number, y: number): string {
  return `${Math.round(x)},${Math.round(y)}`;
}

/**
 * Group wall segments into drawable chains.
 *
 * Rules:
 * - Walls sharing an endpoint with the same thickness are chained together.
 * - T-junctions (3+ walls at a point) break chains — each wall at the junction
 *   becomes its own chain so the overlapping strokes fill the junction naturally.
 * - Thickness changes also break chains.
 * - Closed loops are detected when a chain's start equals its end.
 */
export function buildWallChains(walls: WallSegment[]): WallChain[] {
  if (walls.length === 0) return [];

  // Build adjacency: for each point, list walls touching it
  const adj = new Map<string, { wallIdx: number; otherKey: string }[]>();

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const k1 = ptKey(w.x1, w.y1);
    const k2 = ptKey(w.x2, w.y2);

    if (!adj.has(k1)) adj.set(k1, []);
    adj.get(k1)!.push({ wallIdx: i, otherKey: k2 });

    if (!adj.has(k2)) adj.set(k2, []);
    adj.get(k2)!.push({ wallIdx: i, otherKey: k1 });
  }

  // Mark T-junction points (degree > 2)
  const junctionKeys = new Set<string>();
  for (const [key, entries] of adj) {
    if (entries.length > 2) junctionKeys.add(key);
  }

  // Walk chains
  const visited = new Set<number>();
  const chains: WallChain[] = [];

  for (let i = 0; i < walls.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);

    const w = walls[i];
    const thickness = w.thickness;
    const points: Point[] = [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }];

    // Try to extend forward from the last point
    let extended = true;
    while (extended) {
      extended = false;
      const lastPt = points[points.length - 1];
      const lastKey = ptKey(lastPt.x, lastPt.y);

      // Don't extend through junctions
      if (junctionKeys.has(lastKey)) break;

      const neighbors = adj.get(lastKey);
      if (!neighbors) break;

      for (const nb of neighbors) {
        if (visited.has(nb.wallIdx)) continue;
        const nw = walls[nb.wallIdx];
        if (nw.thickness !== thickness) continue;

        visited.add(nb.wallIdx);
        // Determine which end of the neighbor connects
        const nk1 = ptKey(nw.x1, nw.y1);
        if (nk1 === lastKey) {
          points.push({ x: nw.x2, y: nw.y2 });
        } else {
          points.push({ x: nw.x1, y: nw.y1 });
        }
        extended = true;
        break; // only follow one neighbor per step
      }
    }

    // Try to extend backward from the first point
    extended = true;
    while (extended) {
      extended = false;
      const firstPt = points[0];
      const firstKey = ptKey(firstPt.x, firstPt.y);

      if (junctionKeys.has(firstKey)) break;

      const neighbors = adj.get(firstKey);
      if (!neighbors) break;

      for (const nb of neighbors) {
        if (visited.has(nb.wallIdx)) continue;
        const nw = walls[nb.wallIdx];
        if (nw.thickness !== thickness) continue;

        visited.add(nb.wallIdx);
        const nk1 = ptKey(nw.x1, nw.y1);
        if (nk1 === firstKey) {
          points.unshift({ x: nw.x2, y: nw.y2 });
        } else {
          points.unshift({ x: nw.x1, y: nw.y1 });
        }
        extended = true;
        break;
      }
    }

    // Check if closed loop
    const first = points[0];
    const last = points[points.length - 1];
    const closed =
      points.length > 2 &&
      ptKey(first.x, first.y) === ptKey(last.x, last.y);

    if (closed) {
      points.pop(); // remove duplicate closing point
    }

    chains.push({ points, thickness, closed });
  }

  return chains;
}
