// ---------------------------------------------------------------------------
// Engine — orchestrator that wires all floor-planner components together
// ---------------------------------------------------------------------------

import type {
  FloorPlannerOptions,
  FloorPlannerMode,
  FloorPlanData,
  FurnitureTypeConfig,
  FloorPlannerEventMap,
  Point,
} from '../api/types';

import { FloorPlan } from '../model/FloorPlan';
import { FurnitureType } from '../model/FurnitureType';
import { Camera } from './Camera';
import { Renderer, type RenderState } from './Renderer';
import { HitTester } from './HitTester';
import { SnapEngine } from '../editing/SnapEngine';
import { History } from '../editing/History';
import { ToolManager } from '../editing/ToolManager';
import { WallTool } from '../editing/WallTool';
import { SelectTool } from '../editing/SelectTool';
import { FurnitureTool } from '../editing/FurnitureTool';
import { OpeningTool } from '../editing/OpeningTool';
import { EventBus } from '../interaction/EventBus';
import { EditMode } from '../interaction/EditMode';
import { ViewMode } from '../interaction/ViewMode';
import { resolveShortcuts, type ResolvedShortcuts } from './shortcuts';

// ---- Resolved options with defaults ----------------------------------------

interface ResolvedOptions {
  mode: FloorPlannerMode;
  snap: { grid: boolean; endpoint: boolean; gridSize: number };
  selectableTypes: string[];
  maxHistoryDepth: number;
  shortcuts: ResolvedShortcuts;
}

function resolveOptions(
  options: Partial<FloorPlannerOptions> | undefined,
): ResolvedOptions {
  return {
    mode: options?.mode ?? 'edit',
    snap: {
      grid: options?.snap?.grid ?? true,
      endpoint: options?.snap?.endpoint ?? true,
      gridSize: options?.snap?.gridSize ?? 10,
    },
    selectableTypes: options?.selectableTypes ?? [],
    maxHistoryDepth: options?.maxHistoryDepth ?? 50,
    shortcuts: resolveShortcuts(options?.shortcuts),
  };
}

// ---- Engine class ----------------------------------------------------------

export class Engine {
  // Core
  private readonly canvas: HTMLCanvasElement;
  private readonly ctx: CanvasRenderingContext2D;
  private readonly plan: FloorPlan;
  private readonly camera: Camera;
  private readonly renderer: Renderer;
  private readonly typeRegistry: Map<string, FurnitureType>;
  private readonly hitTester: HitTester;
  private readonly snapEngine: SnapEngine;
  private readonly history: History<FloorPlanData>;
  private readonly eventBus: EventBus<FloorPlannerEventMap>;
  private readonly toolManager: ToolManager;
  private readonly editMode: EditMode;
  private readonly viewMode: ViewMode;
  private readonly selectTool: SelectTool;

  // State
  private currentMode: FloorPlannerMode;
  private dirty = true;
  private renameInput: HTMLInputElement | null = null;
  private animFrameId: number | null = null;

  // Cleanup
  private readonly resizeObserver: ResizeObserver;
  private readonly boundOnMouseDown: (e: MouseEvent) => void;
  private readonly boundOnMouseMove: (e: MouseEvent) => void;
  private readonly boundOnMouseUp: (e: MouseEvent) => void;
  private readonly boundOnKeyDown: (e: KeyboardEvent) => void;
  private readonly boundOnWheel: (e: WheelEvent) => void;
  private readonly boundOnContextMenu: (e: Event) => void;
  private readonly boundOnDoubleClick: (e: MouseEvent) => void;

  private readonly options: ResolvedOptions;

  constructor(
    private readonly container: HTMLElement,
    rawOptions?: Partial<FloorPlannerOptions>,
  ) {
    this.options = resolveOptions(rawOptions);

    // ---- Canvas -----------------------------------------------------------

    this.canvas = document.createElement('canvas');
    this.canvas.style.display = 'block';
    this.canvas.style.width = '100%';
    this.canvas.style.height = '100%';
    this.canvas.tabIndex = 0;
    this.container.appendChild(this.canvas);

    const ctx = this.canvas.getContext('2d');
    if (!ctx) throw new Error('Failed to get 2D context from canvas');
    this.ctx = ctx;

    // Sync initial canvas size
    this.syncCanvasSize();

    // ---- Core components --------------------------------------------------

    this.plan = FloorPlan.create();
    this.camera = new Camera();
    this.renderer = new Renderer();
    this.typeRegistry = new Map<string, FurnitureType>();
    this.hitTester = new HitTester(this.plan, this.typeRegistry);
    this.snapEngine = new SnapEngine(this.options.snap);
    this.history = new History<FloorPlanData>(this.options.maxHistoryDepth);
    this.eventBus = new EventBus<FloorPlannerEventMap>();

    // ---- Tools ------------------------------------------------------------

    this.toolManager = new ToolManager();

    const wallTool = new WallTool(
      this.plan,
      this.snapEngine,
      this.history,
      this.eventBus,
      this.options.shortcuts,
    );

    this.selectTool = new SelectTool(
      this.plan,
      this.hitTester,
      this.snapEngine,
      this.history,
      this.eventBus,
      this.options.shortcuts,
    );

    const furnitureTool = new FurnitureTool(
      this.plan,
      this.snapEngine,
      this.history,
      this.eventBus,
      this.typeRegistry,
    );

    const openingTool = new OpeningTool(
      this.plan,
      this.snapEngine,
      this.history,
      this.eventBus,
    );

    this.toolManager.register(wallTool);
    this.toolManager.register(this.selectTool);
    this.toolManager.register(furnitureTool);
    this.toolManager.register(openingTool);
    this.toolManager.setTool('select');

    // ---- Modes ------------------------------------------------------------

    this.editMode = new EditMode(
      this.toolManager,
      this.history,
      this.plan,
      this.eventBus,
      this.options.shortcuts,
    );

    this.viewMode = new ViewMode(
      this.plan,
      this.hitTester,
      this.eventBus,
      this.options.selectableTypes,
    );

    this.currentMode = this.options.mode;

    // ---- DOM event listeners ----------------------------------------------

    this.boundOnMouseDown = (e: MouseEvent) => this.handleMouseDown(e);
    this.boundOnMouseMove = (e: MouseEvent) => this.handleMouseMove(e);
    this.boundOnMouseUp = (e: MouseEvent) => this.handleMouseUp(e);
    this.boundOnKeyDown = (e: KeyboardEvent) => this.handleKeyDown(e);
    this.boundOnWheel = (e: WheelEvent) => this.handleWheel(e);
    this.boundOnContextMenu = (e: Event) => e.preventDefault();
    this.boundOnDoubleClick = (e: MouseEvent) => this.handleDoubleClick(e);

    this.canvas.addEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.addEventListener('mousemove', this.boundOnMouseMove);
    this.canvas.addEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.addEventListener('keydown', this.boundOnKeyDown);
    this.canvas.addEventListener('wheel', this.boundOnWheel, { passive: false });
    this.canvas.addEventListener('contextmenu', this.boundOnContextMenu);
    this.canvas.addEventListener('dblclick', this.boundOnDoubleClick);

    // Focus canvas on click
    this.canvas.addEventListener('mousedown', () => this.canvas.focus());

    // ---- Resize observer --------------------------------------------------

    this.resizeObserver = new ResizeObserver(() => {
      this.syncCanvasSize();
      this.dirty = true;
    });
    this.resizeObserver.observe(this.container);

    // ---- Start render loop ------------------------------------------------

    this.startRenderLoop();
  }

  // ---- Public methods -----------------------------------------------------

  setMode(mode: FloorPlannerMode): void {
    this.currentMode = mode;
    // Clear stale selection state from both modes
    this.selectTool.clearSelection();
    this.viewMode.clearSelection();
    this.dirty = true;
  }

  setTool(name: string, options?: Record<string, unknown>): void {
    this.toolManager.setTool(name, options);
    this.dirty = true;
  }

  registerFurniture(config: FurnitureTypeConfig): void {
    this.typeRegistry.set(config.id, new FurnitureType(config));
  }

  toJSON(): FloorPlanData {
    return this.plan.toData();
  }

  loadJSON(data: FloorPlanData): void {
    this.plan.loadData(data);
    this.history.push(this.plan.toData());
    this.dirty = true;
  }

  zoomToFit(): void {
    const walls = this.plan.getWalls();
    const furniture = this.plan.getFurniture();

    if (walls.length === 0 && furniture.length === 0) return;

    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;

    for (const wall of walls) {
      const wd = wall.toData();
      minX = Math.min(minX, wd.x1, wd.x2);
      minY = Math.min(minY, wd.y1, wd.y2);
      maxX = Math.max(maxX, wd.x1, wd.x2);
      maxY = Math.max(maxY, wd.y1, wd.y2);
    }

    for (const item of furniture) {
      const bounds = item.getBounds();
      minX = Math.min(minX, bounds.x);
      minY = Math.min(minY, bounds.y);
      maxX = Math.max(maxX, bounds.x + bounds.width);
      maxY = Math.max(maxY, bounds.y + bounds.height);
    }

    const width = maxX - minX || 1;
    const height = maxY - minY || 1;

    const dpr = window.devicePixelRatio || 1;
    this.camera.fitToContent(
      { x: minX, y: minY, width, height },
      this.canvas.width / dpr,
      this.canvas.height / dpr,
    );

    this.dirty = true;
  }

  on<K extends keyof FloorPlannerEventMap>(
    event: K,
    handler: (data: FloorPlannerEventMap[K]) => void,
  ): () => void {
    return this.eventBus.on(event, handler);
  }

  undo(): void {
    const state = this.history.undo();
    if (state) {
      this.plan.loadData(state);
      this.eventBus.emit('change', { plan: this.plan.toData() });
      this.dirty = true;
    }
  }

  redo(): void {
    const state = this.history.redo();
    if (state) {
      this.plan.loadData(state);
      this.eventBus.emit('change', { plan: this.plan.toData() });
      this.dirty = true;
    }
  }

  deleteSelected(): void {
    this.selectTool.deleteSelected();
    this.dirty = true;
  }

  flipDoorDirection(): void {
    this.selectTool.flipDoorDirection();
    this.dirty = true;
  }

  renameFurniture(id: string, name: string | undefined): void {
    const item = this.plan.getFurniture().find(
      (f) => f.toData().id === id,
    );
    if (!item) {
      throw new Error(`Furniture item not found: "${id}"`);
    }
    const resolvedName = name === '' ? undefined : name;
    this.plan.updateFurniture(id, { name: resolvedName });
    this.history.push(this.plan.toData());
    this.eventBus.emit('change', { plan: this.plan.toData() });
    this.dirty = true;
  }

  destroy(): void {
    // Clean up any active rename input
    if (this.renameInput) {
      this.renameInput.remove();
      this.renameInput = null;
    }

    // Stop render loop
    if (this.animFrameId !== null) {
      cancelAnimationFrame(this.animFrameId);
      this.animFrameId = null;
    }

    // Remove event listeners
    this.canvas.removeEventListener('mousedown', this.boundOnMouseDown);
    this.canvas.removeEventListener('mousemove', this.boundOnMouseMove);
    this.canvas.removeEventListener('mouseup', this.boundOnMouseUp);
    this.canvas.removeEventListener('keydown', this.boundOnKeyDown);
    this.canvas.removeEventListener('wheel', this.boundOnWheel);
    this.canvas.removeEventListener('contextmenu', this.boundOnContextMenu);
    this.canvas.removeEventListener('dblclick', this.boundOnDoubleClick);

    // Disconnect resize observer
    this.resizeObserver.disconnect();

    // Remove canvas from container
    if (this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
  }

  // ---- Private event handlers ---------------------------------------------

  private handleMouseDown(e: MouseEvent): void {
    const worldPoint = this.getWorldPoint(e);

    if (this.currentMode === 'edit') {
      this.editMode.onMouseDown(worldPoint, e);
    } else {
      this.viewMode.onMouseDown(worldPoint);
    }

    this.dirty = true;
  }

  private handleMouseMove(e: MouseEvent): void {
    const worldPoint = this.getWorldPoint(e);

    if (this.currentMode === 'edit') {
      this.editMode.onMouseMove(worldPoint, e);
    } else {
      this.viewMode.onMouseMove(worldPoint);
      this.canvas.style.cursor = this.viewMode.getCursor();
    }

    this.dirty = true;
  }

  private handleMouseUp(e: MouseEvent): void {
    const worldPoint = this.getWorldPoint(e);

    if (this.currentMode === 'edit') {
      this.editMode.onMouseUp(worldPoint, e);
    }

    this.dirty = true;
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (this.currentMode === 'edit') {
      this.editMode.onKeyDown(e);
    }

    this.dirty = true;
  }

  private handleWheel(e: WheelEvent): void {
    e.preventDefault();
    const factor = e.deltaY > 0 ? 0.9 : 1.1;
    this.camera.zoomAt(factor, { x: e.offsetX, y: e.offsetY });
    this.dirty = true;
  }

  // ---- Double-click rename ------------------------------------------------

  private handleDoubleClick(e: MouseEvent): void {
    // Only in edit mode
    if (this.currentMode !== 'edit') return;

    // Only when select tool is active with furniture selected
    const selectedId = this.selectTool.getSelectedId();
    const selectedType = this.selectTool.getSelectedType();
    if (!selectedId || selectedType !== 'furniture') return;

    // Verify the double-click is on the selected furniture
    const worldPoint = this.getWorldPoint(e);
    const hit = this.hitTester.hitTestFurniture(worldPoint);
    if (!hit || hit.toData().id !== selectedId) return;

    // Don't open a second input if one is already active
    if (this.renameInput) return;

    const fd = hit.toData();
    this.showRenameInput(fd.id, fd.name ?? '', fd.x, fd.y, fd.width);
  }

  private showRenameInput(
    furnitureId: string,
    currentName: string,
    worldX: number,
    worldY: number,
    worldWidth: number,
  ): void {
    const screenPos = this.camera.worldToScreen({ x: worldX, y: worldY });
    const screenWidth = worldWidth * this.camera.zoom;

    const input = document.createElement('input');
    input.type = 'text';
    input.value = currentName;

    // Position over the furniture center
    const inputWidth = Math.max(screenWidth, 80);
    const inputHeight = 20;
    input.style.position = 'absolute';
    input.style.left = `${screenPos.x - inputWidth / 2}px`;
    input.style.top = `${screenPos.y - inputHeight / 2}px`;
    input.style.width = `${inputWidth}px`;
    input.style.height = `${inputHeight}px`;
    input.style.background = 'rgba(0, 0, 0, 0.7)';
    input.style.color = '#FFFFFF';
    input.style.border = '1px solid #FFD700';
    input.style.borderRadius = '2px';
    input.style.textAlign = 'center';
    input.style.fontSize = '12px';
    input.style.fontFamily = 'sans-serif';
    input.style.outline = 'none';
    input.style.padding = '0 4px';
    input.style.boxSizing = 'border-box';
    input.style.zIndex = '1000';

    this.container.style.position = this.container.style.position || 'relative';
    this.container.appendChild(input);
    this.renameInput = input;

    input.focus();
    input.select();

    const commit = () => {
      if (!this.renameInput) return;
      const value = input.value.trim();
      const name = value === '' ? undefined : value;
      this.plan.updateFurniture(furnitureId, { name });
      this.history.push(this.plan.toData());
      this.eventBus.emit('change', { plan: this.plan.toData() });
      this.dirty = true;
      cleanup();
    };

    const cancel = () => {
      cleanup();
      this.dirty = true;
    };

    const cleanup = () => {
      if (this.renameInput) {
        this.renameInput.remove();
        this.renameInput = null;
      }
    };

    input.addEventListener('keydown', (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        commit();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        cancel();
      }
      // Stop propagation so tool shortcuts don't fire while typing
      e.stopPropagation();
    });

    input.addEventListener('blur', () => {
      // Small timeout to allow Escape keydown to fire before blur
      setTimeout(() => {
        if (this.renameInput) {
          commit();
        }
      }, 0);
    });
  }

  // ---- Coordinate conversion ----------------------------------------------

  private getWorldPoint(e: MouseEvent): Point {
    return this.camera.screenToWorld({ x: e.offsetX, y: e.offsetY });
  }

  // ---- Canvas size sync ---------------------------------------------------

  private syncCanvasSize(): void {
    const rect = this.container.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = rect.width * dpr;
    this.canvas.height = rect.height * dpr;
    this.canvas.style.width = `${rect.width}px`;
    this.canvas.style.height = `${rect.height}px`;
  }

  // ---- Render loop --------------------------------------------------------

  private startRenderLoop(): void {
    const loop = () => {
      if (this.dirty) {
        const state = this.buildRenderState();
        this.renderer.render(
          this.ctx,
          this.plan,
          this.camera,
          state,
          this.typeRegistry,
        );
        this.dirty = false;
      }
      this.animFrameId = requestAnimationFrame(loop);
    };

    this.animFrameId = requestAnimationFrame(loop);
  }

  private buildRenderState(): RenderState {
    if (this.currentMode === 'edit') {
      return {
        showGrid: this.editMode.getShowGrid(),
        selectedId: this.selectTool.getSelectedId(),
        selectedType: this.selectTool.getSelectedType(),
        hoveredId: null,
        toolPreview: this.editMode.getToolPreview(),
        mode: 'edit',
        gridSize: this.options.snap.gridSize,
      };
    }

    // view mode
    return {
      showGrid: false,
      selectedId: this.viewMode.getSelectedId(),
      selectedType: 'furniture',
      hoveredId: this.viewMode.getHoveredId(),
      toolPreview: null,
      mode: 'view',
      gridSize: this.options.snap.gridSize,
    };
  }
}
