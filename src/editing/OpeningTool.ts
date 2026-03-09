// ---------------------------------------------------------------------------
// OpeningTool — place doors and windows on existing walls
// ---------------------------------------------------------------------------

import type { Point, FloorPlanData, FloorPlannerEventMap } from '../api/types';
import type { Tool, ToolPreview } from './Tool';
import type { FloorPlan } from '../model/FloorPlan';
import type { SnapEngine } from './SnapEngine';
import type { History } from './History';
import type { EventBus } from '../interaction/EventBus';

const DEFAULT_OPENING_WIDTH = 40;

interface WallSnapResult {
  wallId: string;
  position: number;
  point: Point;
}

export class OpeningTool implements Tool {
  readonly name = 'opening';

  private openingType: 'door' | 'window' = 'door';
  private wallSnapResult: WallSnapResult | null = null;

  constructor(
    private readonly plan: FloorPlan,
    private readonly snapEngine: SnapEngine,
    private readonly history: History<FloorPlanData>,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
  ) {}

  // ---- Tool interface -------------------------------------------------------

  onMouseDown(_worldPoint: Point, _event: MouseEvent): void {
    if (!this.wallSnapResult) return;

    const { wallId, position } = this.wallSnapResult;

    if (this.openingType === 'door') {
      this.plan.addOpening({
        wallId,
        type: 'door',
        position,
        width: DEFAULT_OPENING_WIDTH,
        direction: 1,
      });
    } else {
      this.plan.addOpening({
        wallId,
        type: 'window',
        position,
        width: DEFAULT_OPENING_WIDTH,
      });
    }

    this.history.push(this.plan.toData());
    this.eventBus.emit('tool:complete', { tool: 'opening', result: null });
    this.eventBus.emit('change', { plan: this.plan.toData() });
  }

  onMouseMove(worldPoint: Point, _event: MouseEvent): void {
    this.wallSnapResult = this.snapEngine.snapToWall(worldPoint, this.plan);
  }

  onMouseUp(_worldPoint: Point, _event: MouseEvent): void {
    // No-op for OpeningTool
  }

  onKeyDown(_event: KeyboardEvent): void {
    // No-op for OpeningTool
  }

  getPreview(): ToolPreview | null {
    if (!this.wallSnapResult) return null;

    return {
      type: 'opening',
      data: {
        wallId: this.wallSnapResult.wallId,
        position: this.wallSnapResult.position,
        openingType: this.openingType,
        point: this.wallSnapResult.point,
      },
    };
  }

  activate(options?: Record<string, unknown>): void {
    this.openingType = (options?.type as 'door' | 'window') ?? 'door';
    this.wallSnapResult = null;
  }

  deactivate(): void {
    this.wallSnapResult = null;
  }
}
