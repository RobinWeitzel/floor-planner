// ---------------------------------------------------------------------------
// Wall model class
// ---------------------------------------------------------------------------

import type { WallData, Point } from '../api/types';

export class Wall {
  private readonly data: WallData;

  constructor(data: WallData) {
    this.data = { ...data };
  }

  /** Return a plain data snapshot. */
  toData(): WallData {
    return { ...this.data };
  }

  /** Euclidean length of the wall. */
  get length(): number {
    const dx = this.data.x2 - this.data.x1;
    const dy = this.data.y2 - this.data.y1;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /** Update wall properties in place. */
  update(partial: Partial<Omit<WallData, 'id'>>): void {
    Object.assign(this.data, partial);
  }

  /** Midpoint of the wall segment. */
  get midpoint(): Point {
    return {
      x: (this.data.x1 + this.data.x2) / 2,
      y: (this.data.y1 + this.data.y2) / 2,
    };
  }
}
