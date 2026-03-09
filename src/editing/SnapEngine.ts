// ---------------------------------------------------------------------------
// SnapEngine — grid, endpoint, and wall snapping
// ---------------------------------------------------------------------------

import type { SnapOptions, Point } from '../api/types';
import type { FloorPlan } from '../model/FloorPlan';
import { nearestPointOnSegment } from '../core/geometry';

const DEFAULT_SNAP_RADIUS = 15;
const DEFAULT_WALL_TOLERANCE = 30;

interface SnapResult {
  point: Point;
  snappedTo?: 'grid' | 'endpoint';
}

interface WallSnapResult {
  wallId: string;
  position: number;
  point: Point;
}

export class SnapEngine {
  private options: Required<SnapOptions>;

  constructor(options: SnapOptions = {}) {
    this.options = {
      grid: options.grid ?? true,
      endpoint: options.endpoint ?? true,
      gridSize: options.gridSize ?? 10,
    };
  }

  // ---- Main snap ----------------------------------------------------------

  /**
   * Snap the given point according to the current options.
   * Priority: endpoint snap first (if within snap radius), then grid snap.
   */
  snap(point: Point, plan: FloorPlan): SnapResult {
    // 1. Try endpoint snap first (higher priority)
    if (this.options.endpoint) {
      const endpointResult = this.tryEndpointSnap(point, plan);
      if (endpointResult) {
        return endpointResult;
      }
    }

    // 2. Try grid snap
    if (this.options.grid) {
      return this.gridSnap(point);
    }

    // 3. Neither enabled — return original
    return { point: { x: point.x, y: point.y } };
  }

  // ---- Wall snap (for openings) -------------------------------------------

  /**
   * Project a point onto the nearest wall segment.
   * Returns the wallId, normalized position (0-1), and projected point.
   * Returns null if no walls exist or the point is too far from any wall.
   */
  snapToWall(point: Point, plan: FloorPlan): WallSnapResult | null {
    const walls = plan.getWalls();
    if (walls.length === 0) {
      return null;
    }

    let bestDist = Infinity;
    let bestResult: WallSnapResult | null = null;

    for (const wall of walls) {
      const data = wall.toData();
      const segStart: Point = { x: data.x1, y: data.y1 };
      const segEnd: Point = { x: data.x2, y: data.y2 };

      const projected = nearestPointOnSegment(point, segStart, segEnd);

      const dx = point.x - projected.x;
      const dy = point.y - projected.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      if (dist < bestDist) {
        bestDist = dist;

        // Compute normalized position along the wall (0-1)
        const wallDx = data.x2 - data.x1;
        const wallDy = data.y2 - data.y1;
        const wallLenSq = wallDx * wallDx + wallDy * wallDy;
        const position =
          wallLenSq === 0
            ? 0
            : ((projected.x - data.x1) * wallDx +
                (projected.y - data.y1) * wallDy) /
              wallLenSq;

        bestResult = {
          wallId: data.id,
          position,
          point: projected,
        };
      }
    }

    if (bestDist > DEFAULT_WALL_TOLERANCE) {
      return null;
    }

    return bestResult;
  }

  // ---- Runtime reconfiguration --------------------------------------------

  /** Update snap options at runtime. */
  updateOptions(options: Partial<SnapOptions>): void {
    if (options.grid !== undefined) this.options.grid = options.grid;
    if (options.endpoint !== undefined) this.options.endpoint = options.endpoint;
    if (options.gridSize !== undefined) this.options.gridSize = options.gridSize;
  }

  // ---- Private helpers ----------------------------------------------------

  private tryEndpointSnap(point: Point, plan: FloorPlan): SnapResult | null {
    const walls = plan.getWalls();
    let bestDist = Infinity;
    let bestPoint: Point | null = null;

    for (const wall of walls) {
      const data = wall.toData();
      const endpoints: Point[] = [
        { x: data.x1, y: data.y1 },
        { x: data.x2, y: data.y2 },
      ];

      for (const ep of endpoints) {
        const dx = point.x - ep.x;
        const dy = point.y - ep.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        if (dist < bestDist) {
          bestDist = dist;
          bestPoint = ep;
        }
      }
    }

    if (bestPoint && bestDist <= DEFAULT_SNAP_RADIUS) {
      return { point: bestPoint, snappedTo: 'endpoint' };
    }

    return null;
  }

  private gridSnap(point: Point): SnapResult {
    const gs = this.options.gridSize;
    return {
      point: {
        x: Math.round(point.x / gs) * gs,
        y: Math.round(point.y / gs) * gs,
      },
      snappedTo: 'grid',
    };
  }
}
