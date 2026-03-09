// ---------------------------------------------------------------------------
// Opening model class
// ---------------------------------------------------------------------------

import type { OpeningData, Point } from '../api/types';
import type { Wall } from './Wall';

export class Opening {
  private readonly data: OpeningData;

  constructor(data: OpeningData) {
    this.data = { ...data };
  }

  /** Return a plain data snapshot. */
  toData(): OpeningData {
    return { ...this.data };
  }

  /** Update opening properties in place. */
  update(partial: Partial<Omit<OpeningData, 'id'>>): void {
    Object.assign(this.data, partial);
  }

  /**
   * Compute the world-space position of this opening along the given wall.
   *
   * The opening's `position` is a normalized value (0-1) that maps along
   * the wall from (x1, y1) to (x2, y2).
   */
  getWorldPosition(wall: Wall): Point {
    const wd = wall.toData();
    return {
      x: wd.x1 + (wd.x2 - wd.x1) * this.data.position,
      y: wd.y1 + (wd.y2 - wd.y1) * this.data.position,
    };
  }
}
