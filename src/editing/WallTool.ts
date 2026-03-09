// ---------------------------------------------------------------------------
// WallTool — draw walls by clicking start and end points, with chaining
// ---------------------------------------------------------------------------

import type { Point, FloorPlanData, FloorPlannerEventMap } from '../api/types';
import type { Tool, ToolPreview } from './Tool';
import type { FloorPlan } from '../model/FloorPlan';
import type { SnapEngine } from './SnapEngine';
import type { History } from './History';
import type { EventBus } from '../interaction/EventBus';
import { matchesShortcut, type ResolvedShortcuts } from '../core/shortcuts';

const DOUBLE_CLICK_THRESHOLD = 300;
const DEFAULT_WALL_THICKNESS = 10;

export class WallTool implements Tool {
  readonly name = 'wall';

  private startPoint: Point | null = null;
  private currentMousePos: Point | null = null;
  private lastClickTime = 0;

  constructor(
    private readonly plan: FloorPlan,
    private readonly snapEngine: SnapEngine,
    private readonly history: History<FloorPlanData>,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
    private readonly shortcuts: ResolvedShortcuts,
  ) {}

  // ---- Tool interface -------------------------------------------------------

  onMouseDown(worldPoint: Point, _event: MouseEvent): void {
    const snapped = this.snapEngine.snap(worldPoint, this.plan).point;
    const now = Date.now();

    if (this.startPoint === null) {
      // First click — set start point
      this.startPoint = snapped;
      this.lastClickTime = now;
      return;
    }

    // Second+ click — create wall from startPoint to snapped point
    this.plan.addWall({
      x1: this.startPoint.x,
      y1: this.startPoint.y,
      x2: snapped.x,
      y2: snapped.y,
      thickness: DEFAULT_WALL_THICKNESS,
    });

    // Push history and emit events
    this.history.push(this.plan.toData());
    this.eventBus.emit('tool:complete', { tool: 'wall', result: null });
    this.eventBus.emit('change', { plan: this.plan.toData() });

    // Chain: end point becomes new start
    this.startPoint = snapped;

    // Double-click detection: reset chain
    const timeSinceLastClick = now - this.lastClickTime;
    if (timeSinceLastClick < DOUBLE_CLICK_THRESHOLD) {
      this.startPoint = null;
      this.currentMousePos = null;
    }

    this.lastClickTime = now;
  }

  onMouseMove(worldPoint: Point, _event: MouseEvent): void {
    this.currentMousePos = this.snapEngine.snap(worldPoint, this.plan).point;
  }

  onMouseUp(_worldPoint: Point, _event: MouseEvent): void {
    // No-op for WallTool
  }

  onKeyDown(event: KeyboardEvent): void {
    if (matchesShortcut(event, this.shortcuts.escape)) {
      this.startPoint = null;
      this.currentMousePos = null;
    }
  }

  getPreview(): ToolPreview | null {
    if (this.startPoint && this.currentMousePos) {
      return {
        type: 'line',
        data: {
          x1: this.startPoint.x,
          y1: this.startPoint.y,
          x2: this.currentMousePos.x,
          y2: this.currentMousePos.y,
        },
      };
    }
    return null;
  }

  activate(_options?: Record<string, unknown>): void {
    this.resetState();
    // Push initial state so undo can restore the "before" state
    this.history.push(this.plan.toData());
  }

  deactivate(): void {
    this.resetState();
  }

  // ---- Private helpers ------------------------------------------------------

  private resetState(): void {
    this.startPoint = null;
    this.currentMousePos = null;
    this.lastClickTime = 0;
  }
}
