// ---------------------------------------------------------------------------
// ViewMode — interaction handler for read-only / view mode
// ---------------------------------------------------------------------------

import type { Point, FloorPlannerEventMap, FurnitureItemData } from '../api/types';
import type { FloorPlan } from '../model/FloorPlan';
import type { HitTester } from '../core/HitTester';
import type { EventBus } from './EventBus';
import type { FurnitureItem } from '../model/FurnitureItem';

export class ViewMode {
  private selectedId: string | null = null;
  private hoveredId: string | null = null;
  private selectableTypes: string[];

  constructor(
    private readonly plan: FloorPlan,
    private readonly hitTester: HitTester,
    private readonly eventBus: EventBus<FloorPlannerEventMap>,
    selectableTypes: string[],
  ) {
    this.selectableTypes = [...selectableTypes];
  }

  // ---- Public accessors ---------------------------------------------------

  getSelectedId(): string | null {
    return this.selectedId;
  }

  getHoveredId(): string | null {
    return this.hoveredId;
  }

  /** Clear any active selection (e.g. when switching modes). */
  clearSelection(): void {
    this.selectedId = null;
    this.hoveredId = null;
  }

  // ---- Selectability ------------------------------------------------------

  /**
   * Determine if a furniture item is selectable.
   * Per-item `selectable` override takes priority. If undefined,
   * falls back to checking if the item's typeId is in selectableTypes.
   */
  isSelectable(item: FurnitureItem): boolean {
    const data = item.toData();
    if (data.selectable === true) return true;
    if (data.selectable === false) return false;
    return this.selectableTypes.includes(data.typeId);
  }

  /** Update the selectable types list at runtime. */
  setSelectableTypes(types: string[]): void {
    this.selectableTypes = [...types];
  }

  // ---- Event handlers -----------------------------------------------------

  onMouseDown(worldPoint: Point): void {
    const hit = this.hitTester.hitTestFurniture(worldPoint);

    if (hit && this.isSelectable(hit)) {
      const data = hit.toData();
      this.selectedId = data.id;
      this.eventBus.emit('select', { item: data });
    } else {
      // Click on empty space or non-selectable item: deselect
      this.selectedId = null;
      this.eventBus.emit('select', { item: null });
    }
  }

  onMouseMove(worldPoint: Point): void {
    const hit = this.hitTester.hitTestFurniture(worldPoint);

    if (hit && this.isSelectable(hit)) {
      this.hoveredId = hit.toData().id;
    } else {
      this.hoveredId = null;
    }
  }

  // ---- Cursor -------------------------------------------------------------

  getCursor(): 'pointer' | 'default' {
    return this.hoveredId !== null ? 'pointer' : 'default';
  }
}
