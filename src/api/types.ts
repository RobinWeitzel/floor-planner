// ---------------------------------------------------------------------------
// Public type definitions for floor-planner
// ---------------------------------------------------------------------------

// ---- Geometry primitives ---------------------------------------------------

export interface Point {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

// ---- Domain data types -----------------------------------------------------

export interface WallData {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
}

export interface OpeningData {
  id: string;
  wallId: string;
  type: "door" | "window";
  /** Normalized position along the wall (0 – 1). */
  position: number;
  width: number;
  /** Door swing direction. Only relevant when type is "door". */
  direction?: 1 | -1;
}

export interface FurnitureItemData {
  id: string;
  typeId: string;
  x: number;
  y: number;
  rotation: number;
  width: number;
  height: number;
  name?: string;
  selectable?: boolean;
  metadata?: Record<string, unknown>;
}

export interface FurnitureTypeConfig {
  id: string;
  label: string;
  shape: "rectangle" | "circle" | "ellipse";
  defaultWidth: number;
  defaultHeight: number;
}

// ---- Floor-plan document ---------------------------------------------------

export interface FloorPlanData {
  version: number;
  walls: WallData[];
  openings: OpeningData[];
  furniture: FurnitureItemData[];
  metadata?: Record<string, unknown>;
}

// ---- Options & configuration -----------------------------------------------

export type FloorPlannerMode = "edit" | "view";

export type ToolType = "select" | "wall" | "furniture" | "opening";

export interface SnapOptions {
  grid?: boolean;
  endpoint?: boolean;
  gridSize?: number;
}

/** Describes a single key binding for a keyboard shortcut. */
export interface KeyBinding {
  /** The key value (KeyboardEvent.key), e.g. `'z'`, `'Delete'`, `'f'`, `'Escape'`. */
  key: string;
  /** Require Ctrl (Windows/Linux) or Cmd (Mac). Default: `false`. */
  ctrlOrCmd?: boolean;
  /** Require Shift. Default: `false`. */
  shift?: boolean;
}

/**
 * Map of action names to their key bindings.
 * Set a value to `false` to disable that shortcut entirely.
 * Unspecified actions keep their defaults.
 */
export interface ShortcutMap {
  undo?: KeyBinding | KeyBinding[] | false;
  redo?: KeyBinding | KeyBinding[] | false;
  delete?: KeyBinding | KeyBinding[] | false;
  flipDirection?: KeyBinding | KeyBinding[] | false;
  escape?: KeyBinding | KeyBinding[] | false;
}

export interface FloorPlannerOptions {
  mode?: FloorPlannerMode;
  snap?: SnapOptions;
  selectableTypes?: string[];
  maxHistoryDepth?: number;
  /** Keyboard shortcut overrides. Omitted actions keep their defaults. */
  shortcuts?: ShortcutMap;
}

// ---- Events ----------------------------------------------------------------

export interface FloorPlannerEventMap {
  select: { item: FurnitureItemData | null };
  change: { plan: FloorPlanData };
  "tool:complete": { tool: ToolType; result: unknown };
}
