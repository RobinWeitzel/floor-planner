// ---------------------------------------------------------------------------
// HitTester — determines what the user clicked on in a floor plan
// ---------------------------------------------------------------------------

import type { Point } from '../api/types';
import { FloorPlan } from '../model/FloorPlan';
import { Wall } from '../model/Wall';
import { Opening } from '../model/Opening';
import { FurnitureItem } from '../model/FurnitureItem';
import { FurnitureType } from '../model/FurnitureType';
import {
  distanceToSegment,
  pointInRotatedRect,
  pointInCircle,
} from './geometry';

// ---------------------------------------------------------------------------
// Result type for hitTestAny
// ---------------------------------------------------------------------------

export interface HitTestResult {
  type: 'wall' | 'furniture' | 'opening';
  item: Wall | FurnitureItem | Opening;
}

// ---------------------------------------------------------------------------
// HitTester class
// ---------------------------------------------------------------------------

export class HitTester {
  private readonly plan: FloorPlan;
  private readonly typeRegistry: Map<string, FurnitureType>;

  constructor(plan: FloorPlan, typeRegistry: Map<string, FurnitureType>) {
    this.plan = plan;
    this.typeRegistry = typeRegistry;
  }

  // ---- Wall hit-testing ---------------------------------------------------

  /**
   * Returns the wall closest to `worldPoint` if it is within `tolerance`
   * distance of a wall segment. Returns `null` otherwise.
   */
  hitTestWall(worldPoint: Point, tolerance: number): Wall | null {
    let bestWall: Wall | null = null;
    let bestDist = Infinity;

    for (const wall of this.plan.getWalls()) {
      const wd = wall.toData();
      const dist = distanceToSegment(
        worldPoint,
        { x: wd.x1, y: wd.y1 },
        { x: wd.x2, y: wd.y2 },
      );
      if (dist <= tolerance && dist < bestDist) {
        bestDist = dist;
        bestWall = wall;
      }
    }

    return bestWall;
  }

  // ---- Furniture hit-testing ----------------------------------------------

  /**
   * Returns the furniture item containing `worldPoint`, or `null`.
   *
   * Shape-based checks:
   * - "rectangle": rotated rect containment
   * - "circle": distance from center <= min(width, height) / 2
   * - "ellipse": transform to local space, check (x/a)^2 + (y/b)^2 <= 1
   *
   * When multiple items overlap, the last one in the list (topmost) wins.
   */
  hitTestFurniture(worldPoint: Point): FurnitureItem | null {
    const items = this.plan.getFurniture();
    // Iterate in reverse so that topmost (last-added) items win
    for (let i = items.length - 1; i >= 0; i--) {
      const item = items[i];
      const data = item.toData();
      const ft = this.typeRegistry.get(data.typeId);
      const shape = ft?.shape ?? 'rectangle';

      if (this.isPointInsideFurniture(worldPoint, data.x, data.y, data.width, data.height, data.rotation, shape)) {
        return item;
      }
    }

    return null;
  }

  /**
   * Check if a point is inside a furniture item given its shape.
   */
  private isPointInsideFurniture(
    point: Point,
    cx: number,
    cy: number,
    width: number,
    height: number,
    rotation: number,
    shape: 'rectangle' | 'circle' | 'ellipse',
  ): boolean {
    const center: Point = { x: cx, y: cy };

    switch (shape) {
      case 'rectangle':
        return pointInRotatedRect(point, center, width, height, rotation);

      case 'circle': {
        const radius = Math.min(width, height) / 2;
        return pointInCircle(point, center, radius);
      }

      case 'ellipse': {
        // Transform point into local (un-rotated) space
        const dx = point.x - cx;
        const dy = point.y - cy;
        const cos = Math.cos(-rotation);
        const sin = Math.sin(-rotation);
        const localX = dx * cos - dy * sin;
        const localY = dx * sin + dy * cos;

        const a = width / 2;
        const b = height / 2;
        return (localX * localX) / (a * a) + (localY * localY) / (b * b) <= 1;
      }

      default:
        return false;
    }
  }

  // ---- Opening hit-testing ------------------------------------------------

  /**
   * Returns the opening closest to `worldPoint` if it is within `tolerance`
   * distance. Returns `null` otherwise.
   */
  hitTestOpening(worldPoint: Point, tolerance: number): Opening | null {
    let bestOpening: Opening | null = null;
    let bestDist = Infinity;

    const walls = this.plan.getWalls();
    const wallMap = new Map<string, Wall>();
    for (const wall of walls) {
      wallMap.set(wall.toData().id, wall);
    }

    for (const opening of this.plan.getOpenings()) {
      const od = opening.toData();
      const wall = wallMap.get(od.wallId);
      if (!wall) continue;

      const worldPos = opening.getWorldPosition(wall);
      const dx = worldPoint.x - worldPos.x;
      const dy = worldPoint.y - worldPos.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      const hitRadius = Math.max(tolerance, od.width / 2);
      if (dist <= hitRadius && dist < bestDist) {
        bestDist = dist;
        bestOpening = opening;
      }
    }

    return bestOpening;
  }

  // ---- Combined hit-test --------------------------------------------------

  /**
   * Check all element types in priority order:
   *   1. Furniture (topmost first)
   *   2. Openings
   *   3. Walls
   *
   * Uses default tolerance of 5 for wall and opening hit-testing.
   */
  hitTestAny(
    worldPoint: Point,
    tolerance: number = 5,
  ): HitTestResult | null {
    // 1. Furniture (no tolerance — uses containment)
    const furniture = this.hitTestFurniture(worldPoint);
    if (furniture) {
      return { type: 'furniture', item: furniture };
    }

    // 2. Openings
    const opening = this.hitTestOpening(worldPoint, tolerance);
    if (opening) {
      return { type: 'opening', item: opening };
    }

    // 3. Walls
    const wall = this.hitTestWall(worldPoint, tolerance);
    if (wall) {
      return { type: 'wall', item: wall };
    }

    return null;
  }
}
