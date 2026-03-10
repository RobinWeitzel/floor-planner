# Blueprint Polish Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Fix wall corner joins to produce clean mitered corners, and reduce storage furniture to 3 distinct top-down types.

**Architecture:** Two independent changes: (1) Renderer.drawWalls() is refactored to group connected walls into chains and draw each chain as a single canvas path with `lineJoin: 'miter'`. (2) Storage furniture is reduced from 8 to 3 types (wardrobe, dresser, shelf-unit) with proper top-down silhouettes; removed types are deleted from DrawingStyle.ts, playground/main.ts, and playground/index.html.

**Tech Stack:** TypeScript, Canvas 2D API, Vitest

---

### Task 1: Remove unused storage furniture from playground

**Files:**
- Modify: `playground/main.ts:7` (selectableTypes array)
- Modify: `playground/main.ts:18-24` (registerFurniture calls)
- Modify: `playground/index.html:209-215` (toolbar buttons)

**Step 1: Update selectableTypes array**

In `playground/main.ts` line 7, change the selectableTypes to remove bookshelf, cabinet, sideboard, chest, utility-rack:

```typescript
selectableTypes: ['sofa', 'table', 'bed', 'chair', 'wardrobe', 'dresser', 'shelf-unit'],
```

**Step 2: Remove registerFurniture calls for deleted types**

In `playground/main.ts`, remove lines 18-19 (bookshelf, cabinet) and lines 21-24 (sideboard, shelf-unit(old dims already fine), chest, utility-rack). Keep only:

```typescript
// Storage furniture
planner.registerFurniture({ id: 'wardrobe', label: 'Wardrobe', shape: 'rectangle', defaultWidth: 60, defaultHeight: 90 });
planner.registerFurniture({ id: 'dresser', label: 'Dresser', shape: 'rectangle', defaultWidth: 60, defaultHeight: 45 });
planner.registerFurniture({ id: 'shelf-unit', label: 'Shelf Unit', shape: 'rectangle', defaultWidth: 70, defaultHeight: 30 });
```

**Step 3: Remove toolbar buttons for deleted types**

In `playground/index.html`, remove the buttons for bookshelf, cabinet, sideboard, chest, utility-rack (lines 209-210, 212-215). Keep only:

```html
<button class="tool-btn" data-tool="furniture" data-type="wardrobe">Wardrobe</button>
<button class="tool-btn" data-tool="furniture" data-type="dresser">Dresser</button>
<button class="tool-btn" data-tool="furniture" data-type="shelf-unit">Shelf Unit</button>
```

**Step 4: Commit**

```bash
git add playground/main.ts playground/index.html
git commit -m "feat: remove unused storage furniture types from playground"
```

---

### Task 2: Remove dead storage draw functions and update tests

**Files:**
- Modify: `src/core/DrawingStyle.ts:69-119` (switch statement)
- Modify: `src/core/DrawingStyle.ts:232-370` (remove drawBookshelf, drawCabinet, drawSideboard, drawChest, drawUtilityRack)
- Modify: `src/core/DrawingStyle.test.ts:66-70` (knownTypes array)

**Step 1: Update the knownTypes array in the test**

In `src/core/DrawingStyle.test.ts` line 66-70, remove 'bookshelf', 'cabinet', 'sideboard', 'chest', 'utility-rack' from the array. Also remove 'closet' since it's just an alias for wardrobe and we're simplifying:

```typescript
const knownTypes = [
  'sofa', 'table', 'bed', 'chair', 'bathtub', 'toilet', 'sink',
  'wardrobe', 'closet', 'dresser', 'shelf-unit',
];
```

**Step 2: Run tests — expect FAIL**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: Tests pass since we only removed types from the tested list — the switch still handles them. But this confirms our reduced list works. (The old types would still return true if tested, but we don't care about them anymore.)

**Step 3: Remove switch cases for deleted types**

In `src/core/DrawingStyle.ts`, remove these switch cases from `drawFurniture()`:
- `case 'bookshelf':` + `drawBookshelf(...)` + `return true;`
- `case 'cabinet':` + `drawCabinet(...)` + `return true;`
- `case 'sideboard':` + `drawSideboard(...)` + `return true;`
- `case 'chest':` + `drawChest(...)` + `return true;`
- `case 'utility-rack':` + `drawUtilityRack(...)` + `return true;`

**Step 4: Remove the 5 dead drawing functions**

Delete these functions entirely from `src/core/DrawingStyle.ts`:
- `drawBookshelf` (lines 232-244)
- `drawCabinet` (lines 246-262)
- `drawSideboard` (lines 288-307)
- `drawChest` (lines 336-352)
- `drawUtilityRack` (lines 354-370)

**Step 5: Run tests — expect PASS**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: All tests pass.

**Step 6: Commit**

```bash
git add src/core/DrawingStyle.ts src/core/DrawingStyle.test.ts
git commit -m "refactor: remove unused storage furniture draw functions"
```

---

### Task 3: Redesign wardrobe silhouette (top-down view)

**Files:**
- Modify: `src/core/DrawingStyle.ts` — rewrite `drawWardrobe`
- Modify: `src/core/DrawingStyle.test.ts` — add silhouette detail test

**Step 1: Write a test verifying wardrobe top-down silhouette details**

Add a new test in `src/core/DrawingStyle.test.ts`:

```typescript
it('drawWardrobe renders top-down silhouette with front-edge door split', () => {
  const ctx = createMockCtx();
  const item = new FurnitureItem({
    id: 'w-1', typeId: 'wardrobe', x: 50, y: 50, rotation: 0, width: 60, height: 90,
  });

  BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 45);

  // Should draw outer rectangle
  expect(ctx.strokeRect).toHaveBeenCalledWith(-30, -45, 60, 90);
  // Should draw a short door-split line at front (bottom) edge, not full height
  // The moveTo/lineTo calls should include a short vertical line near y=hh (bottom)
  const moveToArgs = (ctx.moveTo as any).mock.calls;
  const lineToArgs = (ctx.lineTo as any).mock.calls;
  // At least one moveTo/lineTo pair should be at x=0 (center) near hh (front edge)
  const hasFrontSplit = moveToArgs.some(
    (args: number[]) => args[0] === 0 && args[1] > 30
  );
  expect(hasFrontSplit).toBe(true);
  // Should have small handle dots (filled circles via arc+fill)
  expect(ctx.arc).toHaveBeenCalled();
  expect(ctx.fill).toHaveBeenCalled();
});
```

**Step 2: Run test — expect FAIL**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: FAIL because current wardrobe draws a full-height center split, not a front-edge split.

**Step 3: Rewrite drawWardrobe for top-down view**

Replace the `drawWardrobe` function in `src/core/DrawingStyle.ts`:

```typescript
function drawWardrobe(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle (top surface)
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // Door-split notch at front (bottom) edge — short line extending ~12% inward
  const splitDepth = hh * 0.12;
  ctx.beginPath();
  ctx.moveTo(0, hh);
  ctx.lineTo(0, hh - splitDepth);
  ctx.stroke();
  // Handle dots flanking the split on the front edge
  const handleR = Math.min(hw, hh) * 0.04;
  const handleOffset = hw * 0.12;
  ctx.beginPath();
  ctx.arc(-handleOffset, hh - splitDepth * 0.5, handleR, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(handleOffset, hh - splitDepth * 0.5, handleR, 0, Math.PI * 2);
  ctx.fill();
}
```

**Step 4: Run test — expect PASS**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/core/DrawingStyle.ts src/core/DrawingStyle.test.ts
git commit -m "feat: redesign wardrobe silhouette for top-down view"
```

---

### Task 4: Redesign dresser silhouette (top-down view)

**Files:**
- Modify: `src/core/DrawingStyle.ts` — rewrite `drawDresser`
- Modify: `src/core/DrawingStyle.test.ts` — add silhouette detail test

**Step 1: Write a test verifying dresser top-down silhouette details**

Add a new test:

```typescript
it('drawDresser renders top-down silhouette with front-edge handle dots', () => {
  const ctx = createMockCtx();
  const item = new FurnitureItem({
    id: 'd-1', typeId: 'dresser', x: 50, y: 50, rotation: 0, width: 60, height: 45,
  });

  BlueprintStyle.drawFurniture!(ctx, item, undefined, 30, 22.5);

  // Should draw outer rectangle
  expect(ctx.strokeRect).toHaveBeenCalledWith(-30, -22.5, 60, 45);
  // Should have 3 handle dots (arc+fill calls) along front edge
  // No horizontal drawer lines (no moveTo/lineTo spanning full width)
  expect(ctx.arc).toHaveBeenCalledTimes(3);
  expect(ctx.fill).toHaveBeenCalledTimes(3);
});
```

**Step 2: Run test — expect FAIL**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: FAIL because current dresser draws horizontal lines and 5 handles.

**Step 3: Rewrite drawDresser for top-down view**

Replace the `drawDresser` function:

```typescript
function drawDresser(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Outer rectangle (top surface)
  ctx.strokeRect(-hw, -hh, hw * 2, hh * 2);
  // 3 evenly-spaced handle dots along front (bottom) edge
  const handleR = Math.min(hw, hh) * 0.05;
  const handleY = hh - hh * 0.15;
  for (let i = 0; i < 3; i++) {
    const cx = -hw + (hw * 2) / 4 * (i + 1);
    ctx.beginPath();
    ctx.arc(cx, handleY, handleR, 0, Math.PI * 2);
    ctx.fill();
  }
}
```

**Step 4: Run test — expect PASS**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/core/DrawingStyle.ts src/core/DrawingStyle.test.ts
git commit -m "feat: redesign dresser silhouette for top-down view"
```

---

### Task 5: Redesign shelf-unit silhouette (top-down view)

**Files:**
- Modify: `src/core/DrawingStyle.ts` — rewrite `drawShelfUnit`
- Modify: `src/core/DrawingStyle.test.ts` — add silhouette detail test

**Step 1: Write a test verifying shelf-unit top-down silhouette details**

Add a new test:

```typescript
it('drawShelfUnit renders top-down silhouette with corner posts', () => {
  const ctx = createMockCtx();
  const item = new FurnitureItem({
    id: 's-1', typeId: 'shelf-unit', x: 50, y: 50, rotation: 0, width: 70, height: 30,
  });

  BlueprintStyle.drawFurniture!(ctx, item, undefined, 35, 15);

  // Should draw 4 corner post rectangles (fillRect calls)
  expect(ctx.fillRect).toHaveBeenCalledTimes(4);
  // Should draw connecting edge lines between posts
  expect(ctx.stroke).toHaveBeenCalled();
  // Should use thinner line for front/back edges (save/restore pair)
  expect(ctx.save).toHaveBeenCalled();
  expect(ctx.restore).toHaveBeenCalled();
});
```

**Step 2: Run test — expect FAIL**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: FAIL because current shelf-unit doesn't draw 4 fillRect corner posts.

**Step 3: Rewrite drawShelfUnit for top-down view**

Replace the `drawShelfUnit` function:

```typescript
function drawShelfUnit(ctx: CanvasRenderingContext2D, hw: number, hh: number): void {
  // Four corner posts (small filled rectangles)
  const postW = hw * 0.08;
  const postH = hh * 0.15;
  // Top-left
  ctx.fillRect(-hw, -hh, postW, postH);
  // Top-right
  ctx.fillRect(hw - postW, -hh, postW, postH);
  // Bottom-left
  ctx.fillRect(-hw, hh - postH, postW, postH);
  // Bottom-right
  ctx.fillRect(hw - postW, hh - postH, postW, postH);

  // Side edges (full weight) connecting posts
  ctx.beginPath();
  ctx.moveTo(-hw + postW / 2, -hh);
  ctx.lineTo(-hw + postW / 2, hh);
  ctx.moveTo(hw - postW / 2, -hh);
  ctx.lineTo(hw - postW / 2, hh);
  ctx.stroke();

  // Front/back edges (thinner) for open-frame feel
  ctx.save();
  ctx.lineWidth = ctx.lineWidth * 0.5;
  ctx.beginPath();
  ctx.moveTo(-hw, -hh + postH / 2);
  ctx.lineTo(hw, -hh + postH / 2);
  ctx.moveTo(-hw, hh - postH / 2);
  ctx.lineTo(hw, hh - postH / 2);
  ctx.stroke();
  ctx.restore();
}
```

**Step 4: Run test — expect PASS**

Run: `npx vitest run src/core/DrawingStyle.test.ts`

Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/core/DrawingStyle.ts src/core/DrawingStyle.test.ts
git commit -m "feat: redesign shelf-unit silhouette for top-down view"
```

---

### Task 6: Build wall chain-grouping utility

**Files:**
- Create: `src/core/wallChains.ts`
- Create: `src/core/wallChains.test.ts`

**Step 1: Write failing tests for chain building**

Create `src/core/wallChains.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import { buildWallChains } from './wallChains';

interface SimpleWall {
  id: string;
  x1: number; y1: number;
  x2: number; y2: number;
  thickness: number;
}

describe('buildWallChains', () => {
  it('returns a single chain for two walls sharing an endpoint', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 100 },
    ]);
    expect(chains[0].thickness).toBe(8);
    expect(chains[0].closed).toBe(false);
  });

  it('returns separate chains for disconnected walls', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 200, y1: 200, x2: 300, y2: 200, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(2);
  });

  it('detects a closed loop (rectangle)', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
      { id: 'w3', x1: 100, y1: 100, x2: 0, y2: 100, thickness: 8 },
      { id: 'w4', x1: 0, y1: 100, x2: 0, y2: 0, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].closed).toBe(true);
    expect(chains[0].points).toHaveLength(4);
  });

  it('splits chains at T-junctions (degree > 2)', () => {
    // T-junction: three walls meet at (100,0)
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 200, y2: 0, thickness: 8 },
      { id: 'w3', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    // Each wall becomes its own chain at a T-junction
    expect(chains).toHaveLength(3);
  });

  it('splits chains where thickness changes', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 100, thickness: 12 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(2);
  });

  it('handles a single standalone wall', () => {
    const walls: SimpleWall[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 8 },
    ];
    const chains = buildWallChains(walls);
    expect(chains).toHaveLength(1);
    expect(chains[0].points).toEqual([
      { x: 0, y: 0 },
      { x: 100, y: 0 },
    ]);
    expect(chains[0].closed).toBe(false);
  });

  it('handles empty input', () => {
    const chains = buildWallChains([]);
    expect(chains).toHaveLength(0);
  });
});
```

**Step 2: Run test — expect FAIL**

Run: `npx vitest run src/core/wallChains.test.ts`

Expected: FAIL — module not found.

**Step 3: Implement buildWallChains**

Create `src/core/wallChains.ts`:

```typescript
import type { Point } from '../api/types';

export interface WallSegment {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  thickness: number;
}

export interface WallChain {
  points: Point[];
  thickness: number;
  closed: boolean;
}

/** Round coordinate to avoid float-precision mismatches in adjacency keys. */
function ptKey(x: number, y: number): string {
  return `${Math.round(x)},${Math.round(y)}`;
}

/**
 * Group wall segments into drawable chains.
 *
 * Rules:
 * - Walls sharing an endpoint with the same thickness are chained together.
 * - T-junctions (3+ walls at a point) break chains — each wall at the junction
 *   becomes its own chain so the overlapping strokes fill the junction naturally.
 * - Thickness changes also break chains.
 * - Closed loops are detected when a chain's start equals its end.
 */
export function buildWallChains(walls: WallSegment[]): WallChain[] {
  if (walls.length === 0) return [];

  // Build adjacency: for each point, list walls touching it
  const adj = new Map<string, { wallIdx: number; otherKey: string }[]>();

  for (let i = 0; i < walls.length; i++) {
    const w = walls[i];
    const k1 = ptKey(w.x1, w.y1);
    const k2 = ptKey(w.x2, w.y2);

    if (!adj.has(k1)) adj.set(k1, []);
    adj.get(k1)!.push({ wallIdx: i, otherKey: k2 });

    if (!adj.has(k2)) adj.set(k2, []);
    adj.get(k2)!.push({ wallIdx: i, otherKey: k1 });
  }

  // Mark T-junction points (degree > 2)
  const junctionKeys = new Set<string>();
  for (const [key, entries] of adj) {
    if (entries.length > 2) junctionKeys.add(key);
  }

  // Walk chains
  const visited = new Set<number>();
  const chains: WallChain[] = [];

  for (let i = 0; i < walls.length; i++) {
    if (visited.has(i)) continue;
    visited.add(i);

    const w = walls[i];
    const thickness = w.thickness;
    const points: Point[] = [{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }];

    // Try to extend forward from the last point
    let extended = true;
    while (extended) {
      extended = false;
      const lastPt = points[points.length - 1];
      const lastKey = ptKey(lastPt.x, lastPt.y);

      // Don't extend through junctions
      if (junctionKeys.has(lastKey)) break;

      const neighbors = adj.get(lastKey);
      if (!neighbors) break;

      for (const nb of neighbors) {
        if (visited.has(nb.wallIdx)) continue;
        const nw = walls[nb.wallIdx];
        if (nw.thickness !== thickness) continue;

        visited.add(nb.wallIdx);
        // Determine which end of the neighbor connects
        const nk1 = ptKey(nw.x1, nw.y1);
        if (nk1 === lastKey) {
          points.push({ x: nw.x2, y: nw.y2 });
        } else {
          points.push({ x: nw.x1, y: nw.y1 });
        }
        extended = true;
        break; // only follow one neighbor per step
      }
    }

    // Try to extend backward from the first point
    extended = true;
    while (extended) {
      extended = false;
      const firstPt = points[0];
      const firstKey = ptKey(firstPt.x, firstPt.y);

      if (junctionKeys.has(firstKey)) break;

      const neighbors = adj.get(firstKey);
      if (!neighbors) break;

      for (const nb of neighbors) {
        if (visited.has(nb.wallIdx)) continue;
        const nw = walls[nb.wallIdx];
        if (nw.thickness !== thickness) continue;

        visited.add(nb.wallIdx);
        const nk1 = ptKey(nw.x1, nw.y1);
        if (nk1 === firstKey) {
          points.unshift({ x: nw.x2, y: nw.y2 });
        } else {
          points.unshift({ x: nw.x1, y: nw.y1 });
        }
        extended = true;
        break;
      }
    }

    // Check if closed loop
    const first = points[0];
    const last = points[points.length - 1];
    const closed =
      points.length > 2 &&
      ptKey(first.x, first.y) === ptKey(last.x, last.y);

    if (closed) {
      points.pop(); // remove duplicate closing point
    }

    chains.push({ points, thickness, closed });
  }

  return chains;
}
```

**Step 4: Run test — expect PASS**

Run: `npx vitest run src/core/wallChains.test.ts`

Expected: All tests pass.

**Step 5: Commit**

```bash
git add src/core/wallChains.ts src/core/wallChains.test.ts
git commit -m "feat: add wall chain-building utility for mitered corners"
```

---

### Task 7: Integrate wall chains into Renderer.drawWalls()

**Files:**
- Modify: `src/core/Renderer.ts:216-229` — rewrite `drawWalls()` to use chains

**Step 1: Rewrite drawWalls to use buildWallChains**

Replace the `drawWalls` method in `src/core/Renderer.ts` (lines 216-229):

```typescript
private drawWalls(ctx: CanvasRenderingContext2D, walls: Wall[]): void {
  if (walls.length === 0) return;

  const segments = walls.map(w => {
    const wd = w.toData();
    return { id: wd.id, x1: wd.x1, y1: wd.y1, x2: wd.x2, y2: wd.y2, thickness: wd.thickness || 8 };
  });

  const chains = buildWallChains(segments);

  for (const chain of chains) {
    ctx.save();
    ctx.beginPath();
    ctx.strokeStyle = this.style.wall;
    ctx.lineWidth = chain.thickness;
    ctx.lineCap = this.style.wallLineCap;
    ctx.lineJoin = 'miter';

    const pts = chain.points;
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    if (chain.closed) {
      ctx.closePath();
    }
    ctx.stroke();
    ctx.restore();
  }
}
```

Add the import at the top of `src/core/Renderer.ts`:

```typescript
import { buildWallChains } from './wallChains';
```

**Step 2: Run full test suite**

Run: `npx vitest run`

Expected: All tests pass.

**Step 3: Commit**

```bash
git add src/core/Renderer.ts
git commit -m "feat: use wall chains for clean mitered corner joins"
```

---

### Task 8: Visual verification

**Step 1: Start the dev server and verify visually**

Run the playground and verify:
- Wall corners form clean mitered joins (no three-corner artifact)
- Wardrobe shows top-down view: rectangle with small door-split at front edge
- Dresser shows top-down view: rectangle with 3 handle dots along front edge
- Shelf unit shows top-down view: 4 corner posts with connecting edges
- Removed storage types are gone from toolbar
- Existing furniture (sofa, bed, chair, table, bathtub, toilet, sink) still render correctly

**Step 2: Run full test suite one final time**

Run: `npx vitest run`

Expected: All 252+ tests pass (adjusted for added/changed tests).

**Step 3: Final commit if any fixups needed**
