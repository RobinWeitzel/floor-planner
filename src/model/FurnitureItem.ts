// ---------------------------------------------------------------------------
// FurnitureItem model class
// ---------------------------------------------------------------------------

import type { FurnitureItemData, Rect } from '../api/types';

export class FurnitureItem {
  private data: FurnitureItemData;

  constructor(data: FurnitureItemData) {
    this.data = { ...data };
  }

  /** Return a plain data snapshot. */
  toData(): FurnitureItemData {
    return { ...this.data };
  }

  /** Merge partial updates into this item's data. */
  update(partial: Partial<Omit<FurnitureItemData, 'id'>>): void {
    this.data = { ...this.data, ...partial };
  }

  /**
   * Axis-aligned bounding rectangle centred on (x, y).
   *
   * Note: rotation is not factored into the bounds — this returns the
   * un-rotated rectangle for simplicity (rotation handling belongs in the
   * renderer).
   */
  getBounds(): Rect {
    return {
      x: this.data.x - this.data.width / 2,
      y: this.data.y - this.data.height / 2,
      width: this.data.width,
      height: this.data.height,
    };
  }
}
