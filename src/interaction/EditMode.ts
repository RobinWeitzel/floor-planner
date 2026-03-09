// ---------------------------------------------------------------------------
// EditMode — interaction handler for editing mode
// ---------------------------------------------------------------------------

import type { Point, FloorPlanData, FloorPlannerEventMap } from '../api/types';
import type { ToolManager } from '../editing/ToolManager';
import type { History } from '../editing/History';
import type { FloorPlan } from '../model/FloorPlan';
import type { EventBus } from './EventBus';
import type { ToolPreview } from '../editing/Tool';
import { matchesShortcut, type ResolvedShortcuts } from '../core/shortcuts';

export class EditMode {
  constructor(
    private readonly toolManager: ToolManager,
    private readonly history: History<FloorPlanData>,
    private readonly plan: FloorPlan,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
    private readonly shortcuts: ResolvedShortcuts,
  ) {}

  // ---- Event handlers -----------------------------------------------------

  onMouseDown(worldPoint: Point, event: MouseEvent): void {
    this.toolManager.onMouseDown(worldPoint, event);
  }

  onMouseMove(worldPoint: Point, event: MouseEvent): void {
    this.toolManager.onMouseMove(worldPoint, event);
  }

  onMouseUp(worldPoint: Point, event: MouseEvent): void {
    this.toolManager.onMouseUp(worldPoint, event);
  }

  onKeyDown(event: KeyboardEvent): void {
    if (matchesShortcut(event, this.shortcuts.undo)) {
      event.preventDefault();
      const state = this.history.undo();
      if (state) {
        this.plan.loadData(state);
        this.eventBus.emit('change', { plan: this.plan.toData() });
      }
      return;
    }

    if (matchesShortcut(event, this.shortcuts.redo)) {
      event.preventDefault();
      const state = this.history.redo();
      if (state) {
        this.plan.loadData(state);
        this.eventBus.emit('change', { plan: this.plan.toData() });
      }
      return;
    }

    // Otherwise delegate to tool
    this.toolManager.onKeyDown(event);
  }

  // ---- State queries -------------------------------------------------------

  /** Edit mode always shows the grid. */
  getShowGrid(): boolean {
    return true;
  }

  /** Return the active tool's preview, if any. */
  getToolPreview(): ToolPreview | null {
    return this.toolManager.getActiveTool()?.getPreview() ?? null;
  }
}
