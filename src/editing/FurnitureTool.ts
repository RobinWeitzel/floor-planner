// ---------------------------------------------------------------------------
// FurnitureTool — place furniture items on the floor plan
// ---------------------------------------------------------------------------

import type { Point, FloorPlanData, FloorPlannerEventMap } from '../api/types';
import type { Tool, ToolPreview } from './Tool';
import type { FloorPlan } from '../model/FloorPlan';
import type { SnapEngine } from './SnapEngine';
import type { History } from './History';
import type { EventBus } from '../interaction/EventBus';
import type { FurnitureType } from '../model/FurnitureType';

export class FurnitureTool implements Tool {
  readonly name = 'furniture';

  private typeId: string | null = null;
  private currentMousePos: Point | null = null;

  constructor(
    private readonly plan: FloorPlan,
    private readonly snapEngine: SnapEngine,
    private readonly history: History<FloorPlanData>,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
    private readonly typeRegistry: Map<string, FurnitureType>,
  ) {}

  // ---- Tool interface -------------------------------------------------------

  onMouseDown(worldPoint: Point, _event: MouseEvent): void {
    if (!this.typeId) return;

    const ft = this.typeRegistry.get(this.typeId);
    if (!ft) return;

    const snapped = this.snapEngine.snap(worldPoint, this.plan).point;

    this.plan.addFurniture({
      typeId: this.typeId,
      x: snapped.x,
      y: snapped.y,
      rotation: 0,
      width: ft.defaultWidth,
      height: ft.defaultHeight,
    });

    this.history.push(this.plan.toData());
    this.eventBus.emit('tool:complete', { tool: 'furniture', result: null });
    this.eventBus.emit('change', { plan: this.plan.toData() });
  }

  onMouseMove(worldPoint: Point, _event: MouseEvent): void {
    this.currentMousePos = this.snapEngine.snap(worldPoint, this.plan).point;
  }

  onMouseUp(_worldPoint: Point, _event: MouseEvent): void {
    // No-op for FurnitureTool
  }

  onKeyDown(_event: KeyboardEvent): void {
    // No-op for FurnitureTool
  }

  getPreview(): ToolPreview | null {
    if (!this.typeId || !this.currentMousePos) return null;

    const ft = this.typeRegistry.get(this.typeId);
    if (!ft) return null;

    return {
      type: 'shape',
      data: {
        typeId: this.typeId,
        x: this.currentMousePos.x,
        y: this.currentMousePos.y,
        width: ft.defaultWidth,
        height: ft.defaultHeight,
      },
    };
  }

  activate(options?: Record<string, unknown>): void {
    this.typeId = (options?.typeId as string) ?? null;
    this.currentMousePos = null;
  }

  deactivate(): void {
    this.typeId = null;
    this.currentMousePos = null;
  }
}
