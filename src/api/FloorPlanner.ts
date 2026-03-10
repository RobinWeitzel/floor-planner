// ---------------------------------------------------------------------------
// FloorPlanner — public API facade over Engine
// ---------------------------------------------------------------------------

import { Engine } from '../core/Engine';
import type {
  FloorPlannerOptions,
  FloorPlannerMode,
  ToolType,
  FloorPlanData,
  FurnitureTypeConfig,
  FloorPlannerEventMap,
} from './types';

/**
 * Main entry point for the floor-planner library.
 *
 * Create an instance by passing a container element. The library renders
 * a full-screen canvas inside the container and manages all user interaction.
 *
 * @example
 * ```ts
 * import { FloorPlanner } from 'floor-planner';
 *
 * const planner = new FloorPlanner(document.getElementById('editor')!, {
 *   mode: 'edit',
 *   snap: { grid: true, endpoint: true, gridSize: 10 },
 * });
 *
 * planner.registerFurniture({
 *   id: 'sofa', label: 'Sofa', shape: 'rectangle',
 *   defaultWidth: 80, defaultHeight: 35,
 * });
 *
 * planner.on('change', ({ plan }) => saveToServer(plan));
 * ```
 */
export class FloorPlanner {
  private engine: Engine;

  /**
   * Create a new floor planner instance.
   *
   * @param container - The HTML element to render into. A `<canvas>` is
   *   created automatically and sized to fill this container.
   * @param options - Configuration overrides. All fields are optional.
   *   Defaults: `mode: 'edit'`, `snap: { grid: true, endpoint: true, gridSize: 10 }`,
   *   `selectableTypes: []`, `maxHistoryDepth: 50`.
   */
  constructor(container: HTMLElement, options?: Partial<FloorPlannerOptions>) {
    this.engine = new Engine(container, {
      mode: 'edit',
      snap: { grid: true, endpoint: true, gridSize: 10 },
      selectableTypes: [],
      maxHistoryDepth: 50,
      ...options,
    });
  }

  /**
   * Register a furniture type so it can be placed on the plan.
   * Must be called before using `setTool('furniture', { typeId: '...' })`.
   */
  registerFurniture(config: FurnitureTypeConfig): void {
    this.engine.registerFurniture(config);
  }

  /**
   * Switch between `'edit'` and `'view'` modes.
   * Edit mode enables drawing tools. View mode enables click-to-select
   * on items whose `typeId` is in `selectableTypes`.
   */
  setMode(mode: FloorPlannerMode): void {
    this.engine.setMode(mode);
  }

  /**
   * Activate a drawing/editing tool.
   *
   * | Tool          | Options                              |
   * |---------------|--------------------------------------|
   * | `'select'`    | none                                 |
   * | `'wall'`      | none                                 |
   * | `'furniture'`  | `{ typeId: string }` (required)      |
   * | `'opening'`   | `{ type: 'door' \| 'window' }` (required) |
   */
  setTool(tool: ToolType, options?: Record<string, unknown>): void {
    this.engine.setTool(tool, options);
  }

  /**
   * Serialize the current floor plan to a plain JSON-serializable object.
   * The returned `FloorPlanData` can be stored and later restored with `loadJSON`.
   */
  toJSON(): FloorPlanData {
    return this.engine.toJSON();
  }

  /**
   * Replace the current floor plan with previously serialized data.
   * Clears undo history.
   */
  loadJSON(data: FloorPlanData): void {
    this.engine.loadJSON(data);
  }

  /**
   * Subscribe to an event. Returns an unsubscribe function.
   *
   * | Event            | Payload                                    |
   * |------------------|--------------------------------------------|
   * | `'select'`       | `{ item: FurnitureItemData \| null }`       |
   * | `'change'`       | `{ plan: FloorPlanData }`                  |
   * | `'tool:complete'`| `{ tool: ToolType; result: unknown }`      |
   */
  on<K extends keyof FloorPlannerEventMap>(
    event: K,
    handler: (data: FloorPlannerEventMap[K]) => void,
  ): () => void {
    return this.engine.on(event, handler);
  }

  /** Undo the last change. No-op if history is empty. */
  undo(): void {
    this.engine.undo();
  }

  /** Redo the last undone change. No-op if there is nothing to redo. */
  redo(): void {
    this.engine.redo();
  }

  /** Delete the currently selected item. No-op if nothing is selected. */
  deleteSelected(): void {
    this.engine.deleteSelected();
  }

  /** Flip the swing direction of the currently selected door. No-op if selection is not a door. */
  flipDoorDirection(): void {
    this.engine.flipDoorDirection();
  }

  /**
   * Set or clear a custom name for a furniture item.
   * When set, the name replaces the type label on the canvas.
   * Pass `undefined` or `""` to clear the name and revert to the type label.
   *
   * @throws If no furniture item with the given `id` exists.
   */
  renameFurniture(id: string, name: string | undefined): void {
    this.engine.renameFurniture(id, name);
  }

  /** Pan and zoom the viewport to fit all content. */
  zoomToFit(): void {
    this.engine.zoomToFit();
  }

  /**
   * Remove all event listeners, cancel the render loop, and disconnect
   * observers. Call this when unmounting the component.
   */
  destroy(): void {
    this.engine.destroy();
  }
}
