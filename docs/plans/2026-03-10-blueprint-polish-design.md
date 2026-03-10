# Blueprint Theme Polish — Design

## Overview

Two polish items for the blueprint-themed floor planner:

1. **Wall corner joins** — walls meeting at shared endpoints should form clean mitered corners instead of the current three-corner artifact
2. **Storage furniture top-down silhouettes** — reduce from 8 storage types to 3, redesigned with proper top-down views

---

## 1. Wall Corner Joins

### Problem

Each wall is drawn as an independent canvas stroke (`beginPath` → `moveTo` → `lineTo` → `stroke`) with `lineCap: 'butt'`. When two walls share an endpoint, their separate line endings create a visible gap or three-corner artifact instead of a clean corner.

### Solution

Batch connected walls into single canvas paths so `lineJoin: 'miter'` produces clean sharp corners.

### Implementation

In `Renderer.drawWalls()`:

1. Build an adjacency map keyed by endpoint coordinates (rounded/snapped to avoid floating-point mismatches)
2. Walk the adjacency graph to extract chains — sequences of walls connected end-to-end
3. For each chain: `beginPath()` → `moveTo(first point)` → `lineTo()` for each subsequent point → set `lineJoin: 'miter'` → `stroke()`
4. Standalone walls (no shared endpoints) draw as before

### Edge cases

- **Different thicknesses**: Split into separate chains where thickness changes
- **T-junctions (3+ walls at one point)**: Draw each branch as its own chain; the stroke overlap at the center naturally fills the junction
- **Closed loops**: Use `closePath()` before stroking to get a clean final corner

### Files

- `src/core/Renderer.ts` — rewrite `drawWalls()` with chain-grouping logic

---

## 2. Storage Furniture Reduction

### Problem

8 storage furniture types with front-view silhouettes. Many look nearly identical and inconsistent with the top-down view used for other furniture (sofa, bed, etc.).

### Types to remove

- bookshelf, cabinet, sideboard, chest, utility-rack

### Types to keep (redesigned for top-down)

**Wardrobe** (60w x 90h):
- Outer rectangle (top surface)
- Small door-split notch at the front edge center, extending inward ~10-15% of depth
- Two tiny handle dots flanking the split on the front edge

**Dresser** (60w x 45h):
- Outer rectangle (top surface)
- 3 evenly-spaced small filled dots along the front edge representing drawer pull handles
- No horizontal drawer lines (those are a front view)

**Shelf Unit** (70w x 30h):
- Four small filled rectangles at corners representing vertical posts/uprights
- Thin lines connecting posts along edges (shelf surfaces)
- Front/back edges thinner to convey open-frame structure

### Files

- `src/core/DrawingStyle.ts` — remove 5 draw functions, rewrite `drawWardrobe`, `drawDresser`, `drawShelfUnit`, update switch statement
- `playground/main.ts` — remove 5 `registerFurniture` calls
- `src/core/DrawingStyle.test.ts` — update tests for removed/changed types
