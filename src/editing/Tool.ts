// ---------------------------------------------------------------------------
// Tool — interface for floor-plan editing tools
// ---------------------------------------------------------------------------

import type { Point } from '../api/types';

export interface ToolPreview {
  type: 'line' | 'shape' | 'opening';
  data: unknown;
}

export interface Tool {
  readonly name: string;
  onMouseDown(worldPoint: Point, event: MouseEvent): void;
  onMouseMove(worldPoint: Point, event: MouseEvent): void;
  onMouseUp(worldPoint: Point, event: MouseEvent): void;
  onKeyDown(event: KeyboardEvent): void;
  getPreview(): ToolPreview | null;
  activate(options?: Record<string, unknown>): void;
  deactivate(): void;
}
