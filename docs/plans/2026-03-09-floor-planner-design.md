# Floor Planner Library Design

## Overview

A lightweight, zero-dependency TypeScript library for creating and viewing floor plans on HTML5 Canvas. Framework-agnostic, embeddable in any web app. Ships as ES module + UMD bundle.

**Approach**: Custom canvas engine from scratch. No runtime dependencies. ~20-40 KB minified+gzipped.

## Architecture

```
src/
  core/
    Engine.ts          — Main orchestrator: canvas setup, render loop, mode switching
    Renderer.ts        — Canvas 2D drawing primitives (walls, grid, furniture shapes)
    HitTester.ts       — Point-in-shape / point-near-line detection for clicks
    Camera.ts          — Pan, zoom, coordinate transforms (screen <-> world)
  model/
    FloorPlan.ts       — Root data model: walls, doors/windows, furniture items
    Wall.ts            — Wall segment (two endpoints, thickness)
    Opening.ts         — Door or window (attached to a wall, position along wall, type)
    FurnitureItem.ts   — Placed furniture instance (type, position, rotation, size)
    FurnitureType.ts   — Furniture type definition (shape template, label, default size)
  editing/
    ToolManager.ts     — Manages active tool (wall, select, furniture place, door/window)
    WallTool.ts        — Click-to-place wall segments
    SelectTool.ts      — Select, move, rotate, resize elements
    FurnitureTool.ts   — Drag furniture from palette onto canvas
    OpeningTool.ts     — Place doors/windows on walls
    SnapEngine.ts      — Grid snap, wall endpoint snap, wall-midpoint snap
    History.ts         — Undo/redo via state snapshots
  interaction/
    ViewMode.ts        — View mode: selectable items, hover highlights, click events
    EditMode.ts        — Edit mode: delegates to ToolManager
    EventBus.ts        — Internal pub/sub for decoupled communication
  api/
    FloorPlanner.ts    — Public API class consumers instantiate
    types.ts           — All public TypeScript types/interfaces
    serialization.ts   — toJSON() / fromJSON() for the FloorPlan model
```

**Key principles**:
- Model is pure data — no rendering logic in model classes
- Renderer reads model — one-directional data flow
- Tools produce commands — editing tools emit commands through History for undo/redo
- EventBus for decoupling — tools, modes, and engine communicate through events

## Data Model

```typescript
interface FloorPlanData {
  version: 1;
  walls: WallData[];
  openings: OpeningData[];
  furniture: FurnitureItemData[];
  metadata?: Record<string, unknown>;
}

interface WallData {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
}

interface OpeningData {
  id: string;
  wallId: string;
  type: "door" | "window";
  position: number;         // 0-1 along wall
  width: number;
  direction?: 1 | -1;      // door swing direction
}

interface FurnitureItemData {
  id: string;
  typeId: string;
  x: number; y: number;
  rotation: number;
  width: number;
  height: number;
  selectable?: boolean;
  metadata?: Record<string, unknown>;
}
```

Serialization: `toJSON()` returns `FloorPlanData`, `fromJSON()` reconstructs the model. Version field enables future schema migration.

Furniture types are registered at setup time (not serialized with the plan). The plan stores `typeId` references only.

## Rendering

Layered draw order per frame:
1. Grid (edit mode only) — subtle dotted grid
2. Walls — thick black filled rectangles with joins at corners
3. Openings — doors as arcs with wall gaps; windows as parallel lines
4. Furniture — gray filled shapes with dark border and centered label
5. Selection overlay — blue handles (edit), soft glow (view)
6. Tool preview — ghost segments, snap indicators

Visual style (blueprint aesthetic):
- Background: `#FFFFFF`
- Walls: `#1A1A1A`, ~8px thick at default zoom
- Furniture: fill `#E8E8E8`, stroke `#666666`, labels `#333333`
- Grid: `#DDDDDD` dots
- Selection edit: `#2196F3` handles, dashed border
- Selection view: soft blue glow on hover/selected
- Door arcs: thin black stroke

Camera: pan (middle-mouse/trackpad), zoom (scroll/pinch centered on cursor), fit-to-content on load, min/max zoom bounds.

Render loop: dirty-flag rendering — only re-render when model or view state changes.

## Editing Tools

One tool active at a time via `ToolManager`:

**Wall Tool**: Click to place endpoints. Chains continuously (last endpoint becomes next start). Escape/double-click to end. Ghost line preview while drawing.

**Select Tool** (default): Click to select, drag to move, corner handles for resize, rotation handle above. Delete key removes. Click empty space to deselect.

**Furniture Tool**: Activated with a furniture typeId. Click to place, immediately selected for adjustment.

**Opening Tool**: Hover over wall to see preview. Click to place snapped to wall. Doors get arc indicator, direction toggleable.

**Snap Engine** (runs during all drag/place operations):
- Grid snap: quantize to nearest grid increment (configurable)
- Endpoint snap: wall endpoints attract to nearby endpoints (configurable radius)
- Wall snap: openings constrain to wall line
- Visual indicators at snap targets
- Consumer can enable/disable snap types

**Undo/Redo**: State snapshot approach. Ctrl+Z / Ctrl+Shift+Z (Cmd on Mac). Configurable max depth (default 50).

## View Mode

- All editing tools disabled, no grid
- Furniture selectability configured via `selectableTypes` option or per-item `selectable` flag
- Selectable items: pointer cursor on hover, soft highlight
- Click selectable item: highlight + emit `select` event with item data/metadata
- Click elsewhere: deselect
- Non-selectable items: inert, no hover/cursor/events

## Public API

```typescript
const planner = new FloorPlanner(containerElement, {
  mode: "edit",
  snap: { grid: true, endpoint: true, gridSize: 10 },
  selectableTypes: ["sofa", "table"],
  maxHistoryDepth: 50,
});

planner.registerFurniture({ id: "sofa", label: "Sofa", shape: "rectangle", defaultWidth: 80, defaultHeight: 35 });

planner.setMode("view");
planner.setMode("edit");

planner.setTool("wall");
planner.setTool("select");
planner.setTool("furniture", { typeId: "sofa" });
planner.setTool("opening", { type: "door" });

const json = planner.toJSON();
planner.loadJSON(data);

planner.on("select", (item) => {});
planner.on("change", (plan) => {});
planner.on("tool:complete", (result) => {});

planner.zoomToFit();
planner.destroy();
```

**Not included** (consumer's responsibility): toolbar/palette UI, side panels, file dialogs, image/PDF export.

## Build & Package

- TypeScript strict mode, no `any`
- Vite library mode for bundling
- Vitest for unit tests
- Zero runtime dependencies
- Output: ES module, UMD bundle, TypeScript declarations
- Dev playground in `playground/` with basic toolbar for manual testing
