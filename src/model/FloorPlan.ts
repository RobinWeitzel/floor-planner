// ---------------------------------------------------------------------------
// FloorPlan — root aggregate holding all walls, openings, and furniture
// ---------------------------------------------------------------------------

import type {
  WallData,
  OpeningData,
  FurnitureItemData,
  FloorPlanData,
} from '../api/types';
import { generateId } from './id';
import { Wall } from './Wall';
import { Opening } from './Opening';
import { FurnitureItem } from './FurnitureItem';

export class FloorPlan {
  private version: number;
  private walls: Wall[] = [];
  private openings: Opening[] = [];
  private furniture: FurnitureItem[] = [];
  private metadata?: Record<string, unknown>;

  private constructor(version: number) {
    this.version = version;
  }

  // ---- Static factories ---------------------------------------------------

  /** Create a new, empty floor plan at version 1. */
  static create(): FloorPlan {
    return new FloorPlan(1);
  }

  /** Reconstruct a FloorPlan from serialized data. */
  static fromData(data: FloorPlanData): FloorPlan {
    const plan = new FloorPlan(data.version);
    plan.walls = data.walls.map((w) => new Wall(w));
    plan.openings = data.openings.map((o) => new Opening(o));
    plan.furniture = data.furniture.map((f) => new FurnitureItem(f));
    if (data.metadata) {
      plan.metadata = { ...data.metadata };
    }
    return plan;
  }

  // ---- Walls --------------------------------------------------------------

  addWall(data: Omit<WallData, 'id'>): Wall {
    const wall = new Wall({ ...data, id: generateId() });
    this.walls.push(wall);
    return wall;
  }

  removeWall(id: string): void {
    this.walls = this.walls.filter((w) => w.toData().id !== id);
    // Cascade: remove openings that belong to this wall
    this.openings = this.openings.filter((o) => o.toData().wallId !== id);
  }

  updateWall(
    id: string,
    partial: Partial<Omit<WallData, 'id'>>,
  ): void {
    const wall = this.walls.find((w) => w.toData().id === id);
    if (wall) {
      wall.update(partial);
    }
  }

  getWalls(): Wall[] {
    return [...this.walls];
  }

  // ---- Openings -----------------------------------------------------------

  addOpening(data: Omit<OpeningData, 'id'>): Opening {
    const opening = new Opening({ ...data, id: generateId() });
    this.openings.push(opening);
    return opening;
  }

  removeOpening(id: string): void {
    this.openings = this.openings.filter((o) => o.toData().id !== id);
  }

  updateOpening(
    id: string,
    partial: Partial<Omit<OpeningData, 'id'>>,
  ): void {
    const opening = this.openings.find((o) => o.toData().id === id);
    if (opening) {
      opening.update(partial);
    }
  }

  getOpenings(): Opening[] {
    return [...this.openings];
  }

  // ---- Furniture ----------------------------------------------------------

  addFurniture(data: Omit<FurnitureItemData, 'id'>): FurnitureItem {
    const item = new FurnitureItem({ ...data, id: generateId() });
    this.furniture.push(item);
    return item;
  }

  removeFurniture(id: string): void {
    this.furniture = this.furniture.filter((f) => f.toData().id !== id);
  }

  updateFurniture(
    id: string,
    partial: Partial<Omit<FurnitureItemData, 'id'>>,
  ): void {
    const item = this.furniture.find((f) => f.toData().id === id);
    if (item) {
      item.update(partial);
    }
  }

  getFurniture(): FurnitureItem[] {
    return [...this.furniture];
  }

  // ---- Serialization ------------------------------------------------------

  /** Serialize the entire plan to a plain data object. */
  toData(): FloorPlanData {
    const data: FloorPlanData = {
      version: this.version,
      walls: this.walls.map((w) => w.toData()),
      openings: this.openings.map((o) => o.toData()),
      furniture: this.furniture.map((f) => f.toData()),
    };
    if (this.metadata) {
      data.metadata = { ...this.metadata };
    }
    return data;
  }

  // ---- In-place state replacement -----------------------------------------

  /**
   * Replace all internal state from the given data.
   * This mutates the plan in-place so that all existing references
   * (tools, modes, engine) see the updated state.
   */
  loadData(data: FloorPlanData): void {
    this.version = data.version;
    this.walls = data.walls.map((w) => new Wall(w));
    this.openings = data.openings.map((o) => new Opening(o));
    this.furniture = data.furniture.map((f) => new FurnitureItem(f));
    this.metadata = data.metadata ? { ...data.metadata } : undefined;
  }

  // ---- Clone --------------------------------------------------------------

  /** Create a deep copy of the plan. Mutations on the clone do not affect the original. */
  clone(): FloorPlan {
    return FloorPlan.fromData(this.toData());
  }
}
