// ---------------------------------------------------------------------------
// FurnitureType model class — simple data holder
// ---------------------------------------------------------------------------

import type { FurnitureTypeConfig } from '../api/types';

export class FurnitureType {
  readonly id: string;
  readonly label: string;
  readonly shape: FurnitureTypeConfig['shape'];
  readonly defaultWidth: number;
  readonly defaultHeight: number;

  constructor(config: FurnitureTypeConfig) {
    this.id = config.id;
    this.label = config.label;
    this.shape = config.shape;
    this.defaultWidth = config.defaultWidth;
    this.defaultHeight = config.defaultHeight;
  }

  /** Return a plain config snapshot. */
  toConfig(): FurnitureTypeConfig {
    return {
      id: this.id,
      label: this.label,
      shape: this.shape,
      defaultWidth: this.defaultWidth,
      defaultHeight: this.defaultHeight,
    };
  }
}
