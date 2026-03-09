// ---------------------------------------------------------------------------
// SelectTool — select, move, resize, rotate, and delete floor-plan items
// ---------------------------------------------------------------------------

import type { Point, FloorPlanData, FloorPlannerEventMap } from '../api/types';
import type { Tool, ToolPreview } from './Tool';
import type { FloorPlan } from '../model/FloorPlan';
import type { HitTester } from '../core/HitTester';
import type { SnapEngine } from './SnapEngine';
import type { History } from './History';
import type { EventBus } from '../interaction/EventBus';
import { matchesShortcut, type ResolvedShortcuts } from '../core/shortcuts';

type DragMode = 'move' | 'resize' | 'rotate';

interface DragState {
  mode: DragMode;
  startWorld: Point;
  startItemX: number;
  startItemY: number;
  startItemWidth: number;
  startItemHeight: number;
  startItemRotation: number;
  /** Which corner handle was grabbed (for resize): 0=TL, 1=TR, 2=BR, 3=BL */
  handleIndex?: number;
  /** Wall endpoint storage for wall move */
  startWallX2?: number;
  startWallY2?: number;
}

const HANDLE_SIZE = 6;
const HANDLE_HIT_RADIUS = 10;
const ROTATION_HANDLE_OFFSET = 20;

export class SelectTool implements Tool {
  readonly name = 'select';

  private selectedId: string | null = null;
  private selectedType: 'wall' | 'furniture' | 'opening' | null = null;
  private dragState: DragState | null = null;

  constructor(
    private readonly plan: FloorPlan,
    private readonly hitTester: HitTester,
    private readonly snapEngine: SnapEngine,
    private readonly history: History<FloorPlanData>,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
    private readonly shortcuts: ResolvedShortcuts,
  ) {}

  // ---- Public accessors -----------------------------------------------------

  getSelectedId(): string | null {
    return this.selectedId;
  }

  getSelectedType(): 'wall' | 'furniture' | 'opening' | null {
    return this.selectedType;
  }

  /** Clear any active selection (e.g. when switching modes). */
  clearSelection(): void {
    this.selectedId = null;
    this.selectedType = null;
    this.dragState = null;
  }

  // ---- Tool interface -------------------------------------------------------

  onMouseDown(worldPoint: Point, _event: MouseEvent): void {
    // If we already have a selected wall, check endpoint handles first
    if (this.selectedId && this.selectedType === 'wall') {
      const wall = this.plan.getWalls().find(
        (w) => w.toData().id === this.selectedId,
      );
      if (wall) {
        const wd = wall.toData();
        const endpointIdx = this.getWallEndpointIndex(worldPoint, wd);
        if (endpointIdx !== -1) {
          this.dragState = {
            mode: 'resize',
            startWorld: { x: worldPoint.x, y: worldPoint.y },
            startItemX: wd.x1,
            startItemY: wd.y1,
            startItemWidth: 0,
            startItemHeight: 0,
            startItemRotation: 0,
            startWallX2: wd.x2,
            startWallY2: wd.y2,
            handleIndex: endpointIdx,
          };
          return;
        }
      }
    }

    // If we already have a selected furniture item, check handles first
    if (this.selectedId && this.selectedType === 'furniture') {
      const item = this.plan.getFurniture().find(
        (f) => f.toData().id === this.selectedId,
      );
      if (item) {
        const fd = item.toData();

        // Check rotation handle
        if (this.isNearRotationHandle(worldPoint, fd)) {
          this.dragState = {
            mode: 'rotate',
            startWorld: { x: worldPoint.x, y: worldPoint.y },
            startItemX: fd.x,
            startItemY: fd.y,
            startItemWidth: fd.width,
            startItemHeight: fd.height,
            startItemRotation: fd.rotation,
          };
          return;
        }

        // Check corner resize handles
        const handleIdx = this.getCornerHandleIndex(worldPoint, fd);
        if (handleIdx !== -1) {
          this.dragState = {
            mode: 'resize',
            startWorld: { x: worldPoint.x, y: worldPoint.y },
            startItemX: fd.x,
            startItemY: fd.y,
            startItemWidth: fd.width,
            startItemHeight: fd.height,
            startItemRotation: fd.rotation,
            handleIndex: handleIdx,
          };
          return;
        }
      }
    }

    // Normal hit testing
    const hit = this.hitTester.hitTestAny(worldPoint);

    if (hit) {
      const itemData = hit.item.toData() as { id: string };
      this.selectedId = itemData.id;
      this.selectedType = hit.type;

      // Start move drag for furniture or wall
      if (hit.type === 'furniture') {
        const fData = hit.item.toData() as {
          id: string; x: number; y: number;
          width: number; height: number; rotation: number;
        };
        this.dragState = {
          mode: 'move',
          startWorld: { x: worldPoint.x, y: worldPoint.y },
          startItemX: fData.x,
          startItemY: fData.y,
          startItemWidth: fData.width,
          startItemHeight: fData.height,
          startItemRotation: fData.rotation,
        };
      } else if (hit.type === 'wall') {
        const wData = hit.item.toData() as {
          id: string; x1: number; y1: number; x2: number; y2: number;
        };
        this.dragState = {
          mode: 'move',
          startWorld: { x: worldPoint.x, y: worldPoint.y },
          startItemX: wData.x1,
          startItemY: wData.y1,
          startItemWidth: 0,
          startItemHeight: 0,
          startItemRotation: 0,
          startWallX2: wData.x2,
          startWallY2: wData.y2,
        };
      }
    } else {
      // Click on empty space — deselect
      this.selectedId = null;
      this.selectedType = null;
      this.dragState = null;
    }
  }

  onMouseMove(worldPoint: Point, _event: MouseEvent): void {
    if (!this.dragState || !this.selectedId) return;

    const { mode } = this.dragState;

    if (mode === 'move' && this.selectedType === 'furniture') {
      const dx = worldPoint.x - this.dragState.startWorld.x;
      const dy = worldPoint.y - this.dragState.startWorld.y;
      const newX = this.dragState.startItemX + dx;
      const newY = this.dragState.startItemY + dy;
      const snapped = this.snapEngine.snap({ x: newX, y: newY }, this.plan).point;
      this.plan.updateFurniture(this.selectedId, { x: snapped.x, y: snapped.y });
    } else if (mode === 'move' && this.selectedType === 'wall') {
      const dx = worldPoint.x - this.dragState.startWorld.x;
      const dy = worldPoint.y - this.dragState.startWorld.y;
      const snapped = this.snapEngine.snap(
        { x: this.dragState.startItemX + dx, y: this.dragState.startItemY + dy },
        this.plan,
      ).point;
      const snapDx = snapped.x - this.dragState.startItemX;
      const snapDy = snapped.y - this.dragState.startItemY;
      this.plan.updateWall(this.selectedId, {
        x1: this.dragState.startItemX + snapDx,
        y1: this.dragState.startItemY + snapDy,
        x2: this.dragState.startWallX2! + snapDx,
        y2: this.dragState.startWallY2! + snapDy,
      });
    } else if (mode === 'resize' && this.selectedType === 'wall') {
      this.handleWallEndpointDrag(worldPoint);
    } else if (mode === 'resize') {
      this.handleResize(worldPoint);
    } else if (mode === 'rotate') {
      this.handleRotation(worldPoint);
    }
  }

  onMouseUp(_worldPoint: Point, _event: MouseEvent): void {
    if (this.dragState) {
      this.history.push(this.plan.toData());
      this.eventBus.emit('change', { plan: this.plan.toData() });
      this.dragState = null;
    }
  }

  onKeyDown(event: KeyboardEvent): void {
    if (matchesShortcut(event, this.shortcuts.flipDirection)) {
      this.flipDoorDirection();
      return;
    }

    if (matchesShortcut(event, this.shortcuts.delete)) {
      this.deleteSelected();
      return;
    }
  }

  // ---- Public actions (can be called programmatically) ----------------------

  /** Delete the currently selected item. No-op if nothing is selected. */
  deleteSelected(): void {
    if (!this.selectedId) return;

    const id = this.selectedId;
    const type = this.selectedType;

    if (type === 'furniture') {
      this.plan.removeFurniture(id);
    } else if (type === 'wall') {
      this.plan.removeWall(id);
    } else if (type === 'opening') {
      this.plan.removeOpening(id);
    }

    this.history.push(this.plan.toData());
    this.eventBus.emit('change', { plan: this.plan.toData() });

    this.selectedId = null;
    this.selectedType = null;
  }

  /** Flip the swing direction of the currently selected door. No-op if selection is not a door. */
  flipDoorDirection(): void {
    if (!this.selectedId || this.selectedType !== 'opening') return;

    const opening = this.plan.getOpenings().find(
      (o) => o.toData().id === this.selectedId,
    );
    if (!opening || opening.toData().type !== 'door') return;

    const currentDir = opening.toData().direction ?? 1;
    this.plan.updateOpening(this.selectedId, { direction: currentDir === 1 ? -1 : 1 });
    this.history.push(this.plan.toData());
    this.eventBus.emit('change', { plan: this.plan.toData() });
  }

  getPreview(): ToolPreview | null {
    return null;
  }

  activate(_options?: Record<string, unknown>): void {
    this.resetState();
  }

  deactivate(): void {
    this.resetState();
  }

  // ---- Handle detection -----------------------------------------------------

  /**
   * Returns corner handle index (0-3) if worldPoint is near a corner, -1 otherwise.
   * Corners: 0=TL, 1=TR, 2=BR, 3=BL (in item-local space before rotation).
   */
  private getCornerHandleIndex(
    worldPoint: Point,
    fd: { x: number; y: number; width: number; height: number; rotation: number },
  ): number {
    const halfW = fd.width / 2;
    const halfH = fd.height / 2;
    const corners = [
      { x: -halfW, y: -halfH },
      { x: halfW, y: -halfH },
      { x: halfW, y: halfH },
      { x: -halfW, y: halfH },
    ];

    const local = this.worldToLocal(worldPoint, fd);

    for (let i = 0; i < corners.length; i++) {
      const dx = local.x - corners[i].x;
      const dy = local.y - corners[i].y;
      if (dx * dx + dy * dy <= HANDLE_HIT_RADIUS * HANDLE_HIT_RADIUS) {
        return i;
      }
    }
    return -1;
  }

  /**
   * Check if worldPoint is near the rotation handle (circle above the item).
   */
  private isNearRotationHandle(
    worldPoint: Point,
    fd: { x: number; y: number; width: number; height: number; rotation: number },
  ): boolean {
    const local = this.worldToLocal(worldPoint, fd);
    const halfH = fd.height / 2;
    const handleY = -halfH - ROTATION_HANDLE_OFFSET;
    const dx = local.x;
    const dy = local.y - handleY;
    return dx * dx + dy * dy <= HANDLE_HIT_RADIUS * HANDLE_HIT_RADIUS;
  }

  /**
   * Transform a world point into the item's local coordinate space.
   */
  private worldToLocal(
    worldPoint: Point,
    fd: { x: number; y: number; rotation: number },
  ): Point {
    const dx = worldPoint.x - fd.x;
    const dy = worldPoint.y - fd.y;
    const cos = Math.cos(-fd.rotation);
    const sin = Math.sin(-fd.rotation);
    return {
      x: dx * cos - dy * sin,
      y: dx * sin + dy * cos,
    };
  }

  /**
   * Returns 0 if near endpoint (x1,y1), 1 if near (x2,y2), -1 otherwise.
   */
  private getWallEndpointIndex(
    worldPoint: Point,
    wd: { x1: number; y1: number; x2: number; y2: number },
  ): number {
    const endpoints = [
      { x: wd.x1, y: wd.y1 },
      { x: wd.x2, y: wd.y2 },
    ];
    for (let i = 0; i < endpoints.length; i++) {
      const dx = worldPoint.x - endpoints[i].x;
      const dy = worldPoint.y - endpoints[i].y;
      if (dx * dx + dy * dy <= HANDLE_HIT_RADIUS * HANDLE_HIT_RADIUS) {
        return i;
      }
    }
    return -1;
  }

  // ---- Drag handlers --------------------------------------------------------

  private handleResize(worldPoint: Point): void {
    if (!this.dragState || !this.selectedId) return;
    const { startItemX, startItemY, startItemWidth, startItemHeight, startItemRotation, handleIndex } = this.dragState;

    // Convert mouse position to item's local coordinate system
    const local = this.worldToLocal(worldPoint, {
      x: startItemX,
      y: startItemY,
      rotation: startItemRotation,
    });

    const halfW = startItemWidth / 2;
    const halfH = startItemHeight / 2;

    // Determine new dimensions based on which handle is dragged
    let newWidth = startItemWidth;
    let newHeight = startItemHeight;

    switch (handleIndex) {
      case 0: // TL — local.x is negative, local.y is negative
        newWidth = Math.max(10, halfW - local.x);
        newHeight = Math.max(10, halfH - local.y);
        break;
      case 1: // TR — local.x is positive, local.y is negative
        newWidth = Math.max(10, halfW + local.x);
        newHeight = Math.max(10, halfH - local.y);
        break;
      case 2: // BR — local.x is positive, local.y is positive
        newWidth = Math.max(10, halfW + local.x);
        newHeight = Math.max(10, halfH + local.y);
        break;
      case 3: // BL — local.x is negative, local.y is positive
        newWidth = Math.max(10, halfW - local.x);
        newHeight = Math.max(10, halfH + local.y);
        break;
    }

    this.plan.updateFurniture(this.selectedId, { width: newWidth, height: newHeight });
  }

  private handleWallEndpointDrag(worldPoint: Point): void {
    if (!this.dragState || !this.selectedId) return;
    const { handleIndex } = this.dragState;
    const snapped = this.snapEngine.snap(worldPoint, this.plan).point;

    if (handleIndex === 0) {
      this.plan.updateWall(this.selectedId, { x1: snapped.x, y1: snapped.y });
    } else {
      this.plan.updateWall(this.selectedId, { x2: snapped.x, y2: snapped.y });
    }
  }

  private handleRotation(worldPoint: Point): void {
    if (!this.dragState || !this.selectedId) return;
    const { startItemX, startItemY } = this.dragState;

    // Angle from item center to current mouse position
    const angle = Math.atan2(
      worldPoint.y - startItemY,
      worldPoint.x - startItemX,
    ) + Math.PI / 2; // offset because handle is above (negative Y)

    // Snap to 15° increments
    const step = Math.PI / 12;
    const snappedAngle = Math.round(angle / step) * step;

    this.plan.updateFurniture(this.selectedId, { rotation: snappedAngle });
  }

  // ---- Private helpers ------------------------------------------------------

  private resetState(): void {
    this.selectedId = null;
    this.selectedType = null;
    this.dragState = null;
  }
}
