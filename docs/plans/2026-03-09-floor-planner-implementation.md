# Floor Planner Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Build a zero-dependency TypeScript library for creating/viewing floor plans on HTML5 Canvas.

**Architecture:** Custom canvas engine with pure data model, dirty-flag rendering, command-based undo/redo, and event-driven tool system. Framework-agnostic, mounts to any DOM element.

**Tech Stack:** TypeScript (strict), Vite (library mode), Vitest

**Design Doc:** `docs/plans/2026-03-09-floor-planner-design.md`

---

### Task 1: Project Scaffolding

**Files:**
- Create: `package.json`
- Create: `tsconfig.json`
- Create: `vite.config.ts`
- Create: `vitest.config.ts`
- Create: `src/index.ts` (empty barrel export)

**Step 1: Initialize project**

```bash
cd /Users/robinweitzel/Documents/Code/floor_planner
npm init -y
npm install -D typescript vite vitest
```

**Step 2: Configure TypeScript**

`tsconfig.json` — strict mode, ES2020 target, ESNext modules, declaration emit, source maps. Include `src/**/*`. outDir `dist`.

**Step 3: Configure Vite library mode**

`vite.config.ts` — library entry `src/index.ts`, output formats `['es', 'umd']`, global name `FloorPlanner`, fileName `floor-planner`. Enable dts generation (install `vite-plugin-dts`).

```bash
npm install -D vite-plugin-dts
```

**Step 4: Configure Vitest**

`vitest.config.ts` — environment `node`, include `src/**/*.test.ts`.

**Step 5: Add npm scripts**

In `package.json`: `"dev": "vite"`, `"build": "vite build"`, `"test": "vitest"`, `"test:run": "vitest run"`.

**Step 6: Create directory structure**

```bash
mkdir -p src/{core,model,editing,interaction,api}
touch src/index.ts
```

**Step 7: Verify setup**

```bash
npx vitest run
npx vite build
```

**Step 8: Commit**

```bash
git add -A && git commit -m "chore: scaffold project with Vite, TypeScript, Vitest"
```

---

### Task 2: Public Types

**Files:**
- Create: `src/api/types.ts`

**Step 1: Define all public interfaces**

This file contains all the data interfaces from the design doc:

- `FloorPlanData` (version, walls, openings, furniture, metadata)
- `WallData` (id, x1, y1, x2, y2, thickness)
- `OpeningData` (id, wallId, type, position, width, direction)
- `FurnitureItemData` (id, typeId, x, y, rotation, width, height, selectable, metadata)
- `FurnitureTypeConfig` (id, label, shape: "rectangle"|"circle"|"ellipse", defaultWidth, defaultHeight)
- `FloorPlannerOptions` (mode, snap, selectableTypes, maxHistoryDepth)
- `SnapOptions` (grid, endpoint, gridSize)
- `Point` (x, y)
- `Rect` (x, y, width, height)
- `FloorPlannerMode` = "edit" | "view"
- `ToolType` = "select" | "wall" | "furniture" | "opening"
- `FloorPlannerEventMap` — typed event map for `select`, `change`, `tool:complete`

**Step 2: Export from barrel**

Add `export * from './api/types'` to `src/index.ts`.

**Step 3: Verify build**

```bash
npx vite build
```

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: add public type definitions"
```

---

### Task 3: Data Model

**Files:**
- Create: `src/model/Wall.ts`
- Create: `src/model/Opening.ts`
- Create: `src/model/FurnitureItem.ts`
- Create: `src/model/FurnitureType.ts`
- Create: `src/model/FloorPlan.ts`
- Create: `src/model/FloorPlan.test.ts`

**Step 1: Write failing tests for FloorPlan**

Test cases:
- `FloorPlan.create()` returns empty plan with version 1
- `plan.addWall(data)` adds wall, `plan.getWalls()` returns it
- `plan.removeWall(id)` removes wall and any openings on that wall
- `plan.addOpening(data)` adds opening linked to wall
- `plan.addFurniture(data)` / `plan.removeFurniture(id)` CRUD
- `plan.updateFurniture(id, partial)` merges partial updates
- `plan.clone()` returns deep copy (mutations don't affect original)

```bash
npx vitest run src/model/FloorPlan.test.ts
```

Expected: FAIL

**Step 2: Implement model classes**

Each model class is a thin wrapper around its data interface:
- `Wall` — constructed from `WallData`, exposes `toData(): WallData`, has `length()` and `midpoint()` getters
- `Opening` — constructed from `OpeningData`, exposes `toData()`, has `getWorldPosition(wall: Wall): Point` to compute actual XY from normalized position
- `FurnitureItem` — constructed from `FurnitureItemData`, exposes `toData()`, has `getBounds(): Rect`
- `FurnitureType` — simple data holder from `FurnitureTypeConfig`
- `FloorPlan` — holds arrays of Wall, Opening, FurnitureItem. Methods: `addWall`, `removeWall`, `addOpening`, `removeOpening`, `addFurniture`, `removeFurniture`, `updateFurniture`, `getWalls`, `getOpenings`, `getFurniture`, `clone`, `toData(): FloorPlanData`, `static fromData(data): FloorPlan`

ID generation: use a simple `let counter = 0; export const generateId = () => 'fp_' + (++counter);`  in a `src/model/id.ts` utility.

**Step 3: Run tests to verify pass**

```bash
npx vitest run src/model/FloorPlan.test.ts
```

Expected: PASS

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: implement data model with FloorPlan, Wall, Opening, FurnitureItem"
```

---

### Task 4: Serialization

**Files:**
- Create: `src/api/serialization.ts`
- Create: `src/api/serialization.test.ts`

**Step 1: Write failing tests**

Test cases:
- `serialize(plan)` returns valid `FloorPlanData` JSON-compatible object
- `deserialize(data)` reconstructs a `FloorPlan` with matching walls/openings/furniture
- Round-trip: `deserialize(serialize(plan))` equals original
- `deserialize` with invalid/missing version throws descriptive error
- Metadata survives round-trip

```bash
npx vitest run src/api/serialization.test.ts
```

**Step 2: Implement serialize/deserialize**

- `serialize(plan: FloorPlan): FloorPlanData` — calls `plan.toData()`
- `deserialize(data: FloorPlanData): FloorPlan` — validates version, calls `FloorPlan.fromData(data)`

**Step 3: Run tests, verify pass, commit**

```bash
npx vitest run src/api/serialization.test.ts
git add -A && git commit -m "feat: add serialization/deserialization with round-trip support"
```

---

### Task 5: EventBus

**Files:**
- Create: `src/interaction/EventBus.ts`
- Create: `src/interaction/EventBus.test.ts`

**Step 1: Write failing tests**

Test cases:
- `bus.on('event', handler)` registers handler, `bus.emit('event', data)` calls it with data
- Multiple handlers on same event all fire
- `bus.off('event', handler)` removes specific handler
- `bus.on()` returns an unsubscribe function
- Unknown events don't throw
- Handlers receive correct typed payload

**Step 2: Implement EventBus**

Generic typed EventBus class: `EventBus<T extends Record<string, unknown>>`. Uses `Map<keyof T, Set<Function>>`. Methods: `on(event, handler): () => void`, `off(event, handler)`, `emit(event, data)`.

**Step 3: Run tests, verify pass, commit**

```bash
npx vitest run src/interaction/EventBus.test.ts
git add -A && git commit -m "feat: add typed EventBus for internal pub/sub"
```

---

### Task 6: Geometry Utilities & HitTester

**Files:**
- Create: `src/core/geometry.ts`
- Create: `src/core/geometry.test.ts`
- Create: `src/core/HitTester.ts`
- Create: `src/core/HitTester.test.ts`

**Step 1: Write failing tests for geometry utilities**

Utility functions needed:
- `distanceToSegment(point, segStart, segEnd): number` — shortest distance from point to line segment
- `pointInRect(point, rect): boolean` — including rotation
- `pointInCircle(point, center, radius): boolean`
- `pointInRotatedRect(point, center, width, height, rotation): boolean`
- `segmentsIntersect(a1, a2, b1, b2): Point | null`
- `nearestPointOnSegment(point, segStart, segEnd): Point`
- `normalizeAngle(radians): number`

**Step 2: Implement geometry utilities**

Pure math functions, no dependencies.

**Step 3: Write failing tests for HitTester**

`HitTester` takes a `FloorPlan` and a `FurnitureType` registry. Methods:
- `hitTestWall(worldPoint, tolerance): Wall | null`
- `hitTestFurniture(worldPoint): FurnitureItem | null`
- `hitTestOpening(worldPoint, tolerance): Opening | null`
- `hitTestAny(worldPoint): { type: 'wall'|'furniture'|'opening', item: any } | null`

Test with known geometries and verify correct hit/miss.

**Step 4: Implement HitTester**

Uses geometry utilities. Iterates model items, checks containment/proximity. Returns topmost hit (furniture checked first, then openings, then walls).

**Step 5: Run all tests, commit**

```bash
npx vitest run src/core/
git add -A && git commit -m "feat: add geometry utilities and HitTester"
```

---

### Task 7: Camera

**Files:**
- Create: `src/core/Camera.ts`
- Create: `src/core/Camera.test.ts`

**Step 1: Write failing tests**

Test cases:
- `screenToWorld(point)` applies inverse transform (pan + zoom)
- `worldToScreen(point)` applies forward transform
- `pan(dx, dy)` shifts offset
- `zoomAt(factor, screenPoint)` zooms centered on the given screen point
- Zoom respects min/max bounds
- `fitToContent(bounds, canvasWidth, canvasHeight)` sets zoom/pan to show all content with padding
- Round-trip: `screenToWorld(worldToScreen(p))` ≈ p

**Step 2: Implement Camera**

State: `offsetX`, `offsetY`, `zoom`. Min zoom 0.1, max zoom 10.
- `screenToWorld(p)`: `{ x: (p.x - offsetX) / zoom, y: (p.y - offsetY) / zoom }`
- `worldToScreen(p)`: `{ x: p.x * zoom + offsetX, y: p.y * zoom + offsetY }`
- `zoomAt(factor, screenPoint)`: zoom toward/away from cursor position
- `fitToContent(bounds, cw, ch)`: calculate zoom to fit bounds with 10% padding, center it
- `applyToContext(ctx)`: calls `ctx.setTransform(zoom, 0, 0, zoom, offsetX, offsetY)`

**Step 3: Run tests, commit**

```bash
npx vitest run src/core/Camera.test.ts
git add -A && git commit -m "feat: add Camera with pan, zoom, coordinate transforms"
```

---

### Task 8: SnapEngine

**Files:**
- Create: `src/editing/SnapEngine.ts`
- Create: `src/editing/SnapEngine.test.ts`

**Step 1: Write failing tests**

Test cases:
- Grid snap: `snap({x: 13, y: 27})` with gridSize 10 → `{x: 10, y: 30}`
- Endpoint snap: point near a wall endpoint snaps to it within radius
- Endpoint snap: point far from endpoints stays unchanged
- Wall snap (for openings): projects point onto nearest wall segment
- Snap disabled: returns original point when config says `grid: false`
- Priority: endpoint snap overrides grid snap when both active and endpoint is closer

**Step 2: Implement SnapEngine**

Constructor takes `SnapOptions`. Method: `snap(point: Point, plan: FloorPlan, context?: { excludeWallIds?: string[] }): { point: Point, snappedTo?: 'grid' | 'endpoint' | 'wall' }`.

Logic:
1. If endpoint snap enabled, find nearest wall endpoint within radius. If found, return it.
2. If grid snap enabled, quantize to grid.
3. Return result with snap type for visual indicator.

`snapToWall(point, plan)` — separate method for opening placement. Returns `{ wallId, position, point }` or null.

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/SnapEngine.test.ts
git add -A && git commit -m "feat: add SnapEngine with grid, endpoint, and wall snapping"
```

---

### Task 9: History (Undo/Redo)

**Files:**
- Create: `src/editing/History.ts`
- Create: `src/editing/History.test.ts`

**Step 1: Write failing tests**

Test cases:
- `push(state)` adds snapshot, `undo()` returns previous state
- `redo()` after undo returns forward state
- New `push()` after `undo()` clears redo stack
- Respects `maxDepth` — oldest states discarded when limit reached
- `canUndo` / `canRedo` boolean getters
- `undo()` when empty returns null
- `redo()` when empty returns null

**Step 2: Implement History**

Generic `History<T>` class. Stores `stack: T[]`, `pointer: number`, `maxDepth`.
- `push(state: T)`: truncate after pointer, push, trim if over max
- `undo(): T | null`: decrement pointer, return state
- `redo(): T | null`: increment pointer, return state
- Uses `structuredClone` (or JSON parse/stringify fallback) for deep copy on push

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/History.test.ts
git add -A && git commit -m "feat: add History for undo/redo with configurable depth"
```

---

### Task 10: Renderer

**Files:**
- Create: `src/core/Renderer.ts`
- Create: `src/core/Renderer.test.ts`

**Step 1: Write basic tests**

Since Canvas rendering is hard to unit test pixel-perfectly, focus on:
- Renderer can be constructed with a mock/stubbed `CanvasRenderingContext2D` (use `vitest.fn()` for all methods)
- `render(plan, camera, options)` calls expected context methods (beginPath, moveTo, lineTo, fill, etc.)
- Grid only drawn when `showGrid: true`
- Selection overlay drawn when `selectedId` is set

**Step 2: Implement Renderer**

Class with method `render(ctx, plan, camera, state)` where state includes `showGrid`, `selectedId`, `hoveredId`, `toolPreview`, `mode`.

Drawing methods (private):
- `drawGrid(ctx, camera)` — dots at grid intervals within visible viewport
- `drawWalls(ctx, walls, camera)` — for each wall: draw thick line from (x1,y1) to (x2,y2). Use `lineWidth = wall.thickness * camera.zoom`. Stroke cap `round` for joins.
- `drawOpenings(ctx, openings, walls)` — for doors: clear wall section, draw arc. For windows: clear wall section, draw parallel lines.
- `drawFurniture(ctx, furniture, typeRegistry)` — for each item: save, translate to center, rotate, draw shape (fillRect/arc), draw label, restore.
- `drawSelection(ctx, item, mode)` — edit: blue handles at corners + rotation handle. View: blue glow via `shadowBlur`/`shadowColor`.
- `drawToolPreview(ctx, preview)` — ghost wall line, snap indicator dot.

Colors and style constants in a `THEME` object at top of file.

**Step 3: Run tests, commit**

```bash
npx vitest run src/core/Renderer.test.ts
git add -A && git commit -m "feat: add Renderer with layered drawing for all element types"
```

---

### Task 11: Tool Interface & ToolManager

**Files:**
- Create: `src/editing/Tool.ts` (interface)
- Create: `src/editing/ToolManager.ts`
- Create: `src/editing/ToolManager.test.ts`

**Step 1: Define Tool interface**

```typescript
interface Tool {
  name: string;
  onMouseDown(worldPoint: Point, event: MouseEvent): void;
  onMouseMove(worldPoint: Point, event: MouseEvent): void;
  onMouseUp(worldPoint: Point, event: MouseEvent): void;
  onKeyDown(event: KeyboardEvent): void;
  getPreview(): ToolPreview | null;  // for ghost rendering
  activate(): void;
  deactivate(): void;
}

interface ToolPreview {
  type: 'line' | 'shape' | 'opening';
  data: any;
}
```

**Step 2: Write failing tests for ToolManager**

- `setTool('wall')` activates wall tool, deactivates previous
- `getActiveTool()` returns current tool
- `setTool('select')` is default
- Mouse/key events delegated to active tool

**Step 3: Implement ToolManager**

Holds a `Map<string, Tool>` registry and an `activeTool`. Methods: `register(tool)`, `setTool(name, options?)`, `getActiveTool()`, delegates input events.

**Step 4: Run tests, commit**

```bash
npx vitest run src/editing/ToolManager.test.ts
git add -A && git commit -m "feat: add Tool interface and ToolManager"
```

---

### Task 12: WallTool

**Files:**
- Create: `src/editing/WallTool.ts`
- Create: `src/editing/WallTool.test.ts`

**Step 1: Write failing tests**

Test with a mock FloorPlan and SnapEngine:
- First click sets start point, second click creates wall between start and end
- After wall created, end becomes new start (chaining)
- Escape key cancels current chain, returns to idle
- Double-click ends chain
- `getPreview()` returns ghost line from start to current cursor when drawing
- Snap is applied to click points

**Step 2: Implement WallTool**

State: `startPoint: Point | null`. On mouseDown: if no start, set start (snapped). If start exists, create wall from start to snapped point via `plan.addWall(...)`, set new start = end. On keyDown Escape: reset start. `getPreview()`: if start exists, return line from start to last mouse position.

Emits `tool:complete` event after each wall segment placed.

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/WallTool.test.ts
git add -A && git commit -m "feat: add WallTool with chaining and snap support"
```

---

### Task 13: SelectTool

**Files:**
- Create: `src/editing/SelectTool.ts`
- Create: `src/editing/SelectTool.test.ts`

**Step 1: Write failing tests**

- Click on furniture: selects it (sets `selectedId`)
- Click on wall: selects it
- Click on empty space: deselects
- Drag selected furniture: moves it (updates x, y), snapped
- Delete key on selected item: removes it from plan
- Drag corner handle: resizes furniture
- Rotation handle drag: rotates furniture

**Step 2: Implement SelectTool**

State: `selectedId`, `dragState: { startWorld, startItemPos, type: 'move'|'resize'|'rotate' } | null`.

OnMouseDown: hit-test → if handle hit, start resize/rotate drag. If item hit, select + start move drag. If empty, deselect.
OnMouseMove: if dragging, update item position/size/rotation (snapped).
OnMouseUp: end drag, push history snapshot.
OnKeyDown: Delete → remove selected item, push history.

Handle detection: check if click is within 6px of corner handles or rotation handle (positioned above selection).

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/SelectTool.test.ts
git add -A && git commit -m "feat: add SelectTool with move, resize, rotate, delete"
```

---

### Task 14: FurnitureTool

**Files:**
- Create: `src/editing/FurnitureTool.ts`
- Create: `src/editing/FurnitureTool.test.ts`

**Step 1: Write failing tests**

- Activated with `typeId`, click places furniture of that type at snapped position
- Placed furniture uses default width/height from FurnitureType
- After placement, emits `tool:complete` with new item
- `getPreview()` returns ghost shape at cursor position

**Step 2: Implement FurnitureTool**

On activate: store `typeId`, look up `FurnitureType` for defaults.
OnMouseDown: create `FurnitureItem` at snapped point with defaults, add to plan, push history, emit event.
`getPreview()`: return shape at last mouse position.

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/FurnitureTool.test.ts
git add -A && git commit -m "feat: add FurnitureTool for placing furniture items"
```

---

### Task 15: OpeningTool

**Files:**
- Create: `src/editing/OpeningTool.ts`
- Create: `src/editing/OpeningTool.test.ts`

**Step 1: Write failing tests**

- Hover near wall: `getPreview()` returns opening snapped to wall
- Click: places door/window on nearest wall at correct normalized position
- Opening direction defaults to 1, can be toggled
- Click far from any wall: no placement
- Opening width respects default

**Step 2: Implement OpeningTool**

On activate: store `type: 'door' | 'window'`.
OnMouseMove: use `snapEngine.snapToWall(point, plan)` → store preview.
OnMouseDown: if snap result exists, create opening on that wall at that position.

`getPreview()`: return the snapped opening preview for ghost rendering.

**Step 3: Run tests, commit**

```bash
npx vitest run src/editing/OpeningTool.test.ts
git add -A && git commit -m "feat: add OpeningTool for placing doors and windows on walls"
```

---

### Task 16: EditMode & ViewMode

**Files:**
- Create: `src/interaction/EditMode.ts`
- Create: `src/interaction/ViewMode.ts`
- Create: `src/interaction/ViewMode.test.ts`

**Step 1: Write failing tests for ViewMode**

- Click on selectable furniture: emits `select` event with item data
- Click on non-selectable furniture: no event
- Click empty space: emits `select` with null (deselect)
- Hover on selectable: sets `hoveredId`
- Hover on non-selectable: no hover state
- `isSelectable(item)` checks `selectableTypes` config and per-item override

**Step 2: Implement ViewMode**

Handles mouse events for view mode. Uses HitTester. Checks selectability via config (`selectableTypes` array) and per-item `selectable` flag. Manages `selectedId` and `hoveredId` state. Emits events via EventBus.

**Step 3: Implement EditMode**

Thin wrapper: delegates all mouse/key events to `ToolManager`. Sets `showGrid: true`. Manages keyboard shortcuts: Ctrl+Z → History.undo(), Ctrl+Shift+Z → History.redo().

**Step 4: Run tests, commit**

```bash
npx vitest run src/interaction/
git add -A && git commit -m "feat: add EditMode and ViewMode interaction handlers"
```

---

### Task 17: Engine

**Files:**
- Create: `src/core/Engine.ts`

**Step 1: Implement Engine**

The Engine is the orchestrator that wires everything together. Not easily unit tested in isolation — tested via integration through the public API and playground.

Responsibilities:
- Creates and manages the `<canvas>` element inside the container
- Instantiates: Camera, Renderer, HitTester, SnapEngine, History, ToolManager, EventBus, EditMode, ViewMode
- Registers all tools with ToolManager
- Sets up DOM event listeners on canvas: mousedown, mousemove, mouseup, keydown, wheel, contextmenu (prevent default)
- Translates DOM events → world coordinates via Camera → delegates to active mode (EditMode or ViewMode)
- Handles wheel events for zoom, middle-mouse for pan
- Maintains dirty flag; calls `requestAnimationFrame` only when dirty
- Provides `setMode(mode)` to switch between edit/view
- Handles canvas resize via `ResizeObserver`
- `destroy()`: remove listeners, observer, canvas

**Step 2: Commit**

```bash
git add -A && git commit -m "feat: add Engine orchestrator"
```

---

### Task 18: FloorPlanner Public API

**Files:**
- Create: `src/api/FloorPlanner.ts`
- Modify: `src/index.ts` — export everything

**Step 1: Implement FloorPlanner class**

Thin facade over Engine:

```typescript
class FloorPlanner {
  constructor(container: HTMLElement, options?: Partial<FloorPlannerOptions>)
  registerFurniture(config: FurnitureTypeConfig): void
  setMode(mode: FloorPlannerMode): void
  setTool(tool: ToolType, options?: Record<string, unknown>): void
  toJSON(): FloorPlanData
  loadJSON(data: FloorPlanData): void
  on<K extends keyof FloorPlannerEventMap>(event: K, handler: (data: FloorPlannerEventMap[K]) => void): () => void
  zoomToFit(): void
  destroy(): void
}
```

Each method delegates to the Engine. Constructor creates Engine with merged default options.

**Step 2: Update barrel exports in `src/index.ts`**

Export: `FloorPlanner` (default + named), all public types, `serialize`, `deserialize`.

**Step 3: Verify build**

```bash
npx vite build
```

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: add FloorPlanner public API facade"
```

---

### Task 19: Dev Playground

**Files:**
- Create: `playground/index.html`
- Create: `playground/main.ts`
- Modify: `vite.config.ts` — add dev server config pointing to playground

**Step 1: Create playground HTML**

Simple HTML page with:
- A `<div id="floor-plan">` container (fills most of viewport)
- A toolbar row with buttons: Select, Wall, Door, Window, and a few furniture buttons (Sofa, Table, Bed)
- Undo/Redo buttons
- Mode toggle: Edit / View
- Minimal CSS: dark toolbar bar at top, white canvas area

**Step 2: Create playground main.ts**

- Import `FloorPlanner` from `../src`
- Instantiate with container div
- Register furniture types: sofa (rect 80x35), table (rect 60x60), bed (rect 90x60), chair (rect 25x25), bathtub (ellipse 70x35)
- Wire toolbar buttons to `setTool()` / `setMode()` calls
- Wire undo/redo buttons
- Add `on('select')` listener that logs to console
- Add `on('change')` listener that saves to localStorage
- On load, try to restore from localStorage via `loadJSON()`

**Step 3: Test manually**

```bash
npx vite --open playground/index.html
```

Verify: can draw walls, place doors/windows, place furniture, select/move items, undo/redo, switch to view mode, select furniture in view mode.

**Step 4: Commit**

```bash
git add -A && git commit -m "feat: add dev playground with toolbar and localStorage persistence"
```

---

### Task 20: Build, Polish & Package

**Files:**
- Modify: `package.json` — add `main`, `module`, `types`, `files`, `exports` fields
- Create: `.gitignore`
- Verify: `npx vite build` produces correct output

**Step 1: Configure package.json exports**

```json
{
  "main": "dist/floor-planner.umd.js",
  "module": "dist/floor-planner.es.js",
  "types": "dist/index.d.ts",
  "exports": {
    ".": {
      "import": "./dist/floor-planner.es.js",
      "require": "./dist/floor-planner.umd.js",
      "types": "./dist/index.d.ts"
    }
  },
  "files": ["dist"]
}
```

**Step 2: Create .gitignore**

```
node_modules/
dist/
.DS_Store
```

**Step 3: Run full test suite and build**

```bash
npx vitest run
npx vite build
```

**Step 4: Commit**

```bash
git add -A && git commit -m "chore: finalize build config and package exports"
```

---

## Task Dependency Graph

```
Task 1 (scaffolding)
  → Task 2 (types)
    → Task 3 (data model)
      → Task 4 (serialization)
      → Task 5 (EventBus)
      → Task 6 (geometry + HitTester)
      → Task 7 (Camera)
      → Task 8 (SnapEngine)
      → Task 9 (History)
        → Task 10 (Renderer)
        → Task 11 (ToolManager)
          → Task 12 (WallTool)
          → Task 13 (SelectTool)
          → Task 14 (FurnitureTool)
          → Task 15 (OpeningTool)
            → Task 16 (EditMode + ViewMode)
              → Task 17 (Engine)
                → Task 18 (Public API)
                  → Task 19 (Playground)
                    → Task 20 (Build + Polish)
```

**Parallelizable groups** (after Task 3):
- Group A: Tasks 4, 5, 6, 7, 8, 9 (independent of each other)
- Group B: Tasks 12, 13, 14, 15 (independent of each other, depend on Task 11)
