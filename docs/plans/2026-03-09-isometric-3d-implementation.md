# Isometric 3D View Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Replace the 2D Canvas renderer with a Three.js isometric 3D view that supports full editing.

**Architecture:** The data model and editing tools stay unchanged — they operate on 2D floor-plane coordinates. We replace the rendering layer (Renderer → SceneRenderer), camera (Camera → IsometricCamera), and hit-testing (HitTester → RaycastHitTester). New modules: GeometryFactory, FloorDetector. Engine is updated to wire the new components.

**Tech Stack:** TypeScript, Three.js (peer dep), Vitest

**Design doc:** `docs/plans/2026-03-09-isometric-3d-view-design.md`

---

### Task 1: Install Three.js dependencies and configure build

**Files:**
- Modify: `package.json`
- Modify: `vite.config.ts`

**Step 1: Install three and @types/three**

Run: `npm install --save-dev three @types/three`

**Step 2: Add three as peer dependency in package.json**

Add to `package.json`:
```json
"peerDependencies": {
  "three": ">=0.160.0"
}
```

**Step 3: Mark three as external in vite.config.ts**

Update `vite.config.ts` build config to externalize `three` so it's not bundled:

```ts
build: {
  lib: {
    entry: resolve(__dirname, 'src/index.ts'),
    name: 'FloorPlanner',
    formats: ['es', 'umd'],
    fileName: 'floor-planner',
  },
  rollupOptions: {
    external: ['three'],
    output: {
      globals: {
        three: 'THREE',
      },
    },
  },
},
```

**Step 4: Verify build still works**

Run: `npm run build`
Expected: Build succeeds with no errors.

**Step 5: Verify tests still pass**

Run: `npm run test:run`
Expected: All existing tests pass.

**Step 6: Commit**

```bash
git add package.json package-lock.json vite.config.ts
git commit -m "feat: add three.js as peer dependency and externalize in build"
```

---

### Task 2: Create IsometricCamera

The `IsometricCamera` wraps a Three.js `OrthographicCamera` at the isometric angle and exposes the same interface as the current `Camera` class. This is the most critical piece — all tools depend on `screenToWorld` to convert mouse events.

**Files:**
- Create: `src/core/IsometricCamera.ts`
- Create: `src/core/IsometricCamera.test.ts`

**Step 1: Write the failing tests**

Create `src/core/IsometricCamera.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { IsometricCamera } from './IsometricCamera';

describe('IsometricCamera', () => {
  describe('construction', () => {
    it('can be constructed with canvas dimensions', () => {
      const cam = new IsometricCamera(800, 600);
      expect(cam).toBeDefined();
      expect(cam.zoom).toBe(1);
    });
  });

  describe('screenToWorld', () => {
    it('returns a Point with x and y', () => {
      const cam = new IsometricCamera(800, 600);
      const result = cam.screenToWorld({ x: 400, y: 300 });
      expect(typeof result.x).toBe('number');
      expect(typeof result.y).toBe('number');
    });

    it('round-trips with worldToScreen', () => {
      const cam = new IsometricCamera(800, 600);
      const original = { x: 42, y: -17 };
      const screen = cam.worldToScreen(original);
      const roundTrip = cam.screenToWorld(screen);
      expect(roundTrip.x).toBeCloseTo(original.x, 1);
      expect(roundTrip.y).toBeCloseTo(original.y, 1);
    });
  });

  describe('worldToScreen', () => {
    it('returns a Point with x and y', () => {
      const cam = new IsometricCamera(800, 600);
      const result = cam.worldToScreen({ x: 100, y: 100 });
      expect(typeof result.x).toBe('number');
      expect(typeof result.y).toBe('number');
    });

    it('round-trips with screenToWorld', () => {
      const cam = new IsometricCamera(800, 600);
      const original = { x: 300, y: 250 };
      const roundTrip = cam.worldToScreen(cam.screenToWorld(original));
      expect(roundTrip.x).toBeCloseTo(original.x, 1);
      expect(roundTrip.y).toBeCloseTo(original.y, 1);
    });
  });

  describe('pan', () => {
    it('shifts the camera target and affects screenToWorld', () => {
      const cam = new IsometricCamera(800, 600);
      const before = cam.screenToWorld({ x: 400, y: 300 });
      cam.pan(50, 50);
      const after = cam.screenToWorld({ x: 400, y: 300 });
      // Panning should change what world point is at screen center
      expect(after.x).not.toBeCloseTo(before.x, 0);
    });
  });

  describe('zoomAt', () => {
    it('changes the zoom level', () => {
      const cam = new IsometricCamera(800, 600);
      cam.zoomAt(2, { x: 400, y: 300 });
      expect(cam.zoom).toBeCloseTo(2);
    });

    it('keeps the world point under the screen point stable', () => {
      const cam = new IsometricCamera(800, 600);
      const screenPt = { x: 200, y: 200 };
      const worldBefore = cam.screenToWorld(screenPt);
      cam.zoomAt(1.5, screenPt);
      const screenAfter = cam.worldToScreen(worldBefore);
      expect(screenAfter.x).toBeCloseTo(screenPt.x, 0);
      expect(screenAfter.y).toBeCloseTo(screenPt.y, 0);
    });

    it('clamps zoom to minimum 0.1', () => {
      const cam = new IsometricCamera(800, 600);
      cam.zoomAt(0.01, { x: 0, y: 0 });
      expect(cam.zoom).toBeGreaterThanOrEqual(0.1);
    });

    it('clamps zoom to maximum 10', () => {
      const cam = new IsometricCamera(800, 600);
      cam.zoomAt(20, { x: 0, y: 0 });
      expect(cam.zoom).toBeLessThanOrEqual(10);
    });
  });

  describe('fitToContent', () => {
    it('adjusts zoom and pan to frame the given bounds', () => {
      const cam = new IsometricCamera(800, 600);
      cam.fitToContent({ x: 0, y: 0, width: 200, height: 200 }, 800, 600);
      // After fitting, the center of bounds should map roughly to screen center
      const center = cam.worldToScreen({ x: 100, y: 100 });
      expect(center.x).toBeCloseTo(400, -1);
      expect(center.y).toBeCloseTo(300, -1);
    });
  });

  describe('resize', () => {
    it('updates the camera frustum for new canvas dimensions', () => {
      const cam = new IsometricCamera(800, 600);
      cam.resize(1600, 1200);
      // Should not throw, and round-trip should still work
      const p = { x: 50, y: 50 };
      const rt = cam.screenToWorld(cam.worldToScreen(p));
      expect(rt.x).toBeCloseTo(p.x, 1);
      expect(rt.y).toBeCloseTo(p.y, 1);
    });
  });

  describe('getThreeCamera', () => {
    it('returns a THREE.OrthographicCamera', () => {
      const cam = new IsometricCamera(800, 600);
      const threeCamera = cam.getThreeCamera();
      expect(threeCamera).toBeDefined();
      expect(threeCamera.isOrthographicCamera).toBe(true);
    });
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/IsometricCamera.test.ts`
Expected: FAIL — module not found

**Step 3: Implement IsometricCamera**

Create `src/core/IsometricCamera.ts`:

The key math:
- True isometric: camera rotated 45° around Y, tilted arctan(1/√2) ≈ 35.264° down
- `screenToWorld`: use `THREE.Raycaster` to cast from screen NDC onto a `THREE.Plane` at y=0, return the intersection as 2D `{x, z}` mapped to `{x, y}`
- `worldToScreen`: project `THREE.Vector3(x, 0, y)` through camera, convert from NDC to screen pixels
- `pan(dx, dy)`: convert screen-space delta to floor-plane delta using the camera's right/up vectors projected onto the floor plane, then shift the camera position + target
- `zoomAt(factor, screenPoint)`: record the world point under `screenPoint`, multiply frustum size by `1/factor`, then shift camera so the world point stays at `screenPoint`
- Zoom is stored as a multiplier; the frustum half-sizes are `baseHalf / zoom`

The class must expose:
- `screenToWorld(p: Point): Point`
- `worldToScreen(p: Point): Point`
- `pan(dx: number, dy: number): void`
- `zoomAt(factor: number, screenPoint: Point): void`
- `fitToContent(bounds: Rect, canvasW: number, canvasH: number): void`
- `resize(width: number, height: number): void`
- `get zoom(): number`
- `getThreeCamera(): THREE.OrthographicCamera`

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/IsometricCamera.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/IsometricCamera.ts src/core/IsometricCamera.test.ts
git commit -m "feat: add IsometricCamera with Three.js OrthographicCamera"
```

---

### Task 3: Create GeometryFactory — wall geometry

The `GeometryFactory` converts 2D floor plan data into Three.js meshes. Start with walls only.

**Files:**
- Create: `src/core/GeometryFactory.ts`
- Create: `src/core/GeometryFactory.test.ts`

**Step 1: Write failing tests for wall geometry**

Create `src/core/GeometryFactory.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { GeometryFactory } from './GeometryFactory';
import type { WallData } from '../api/types';

describe('GeometryFactory', () => {
  describe('createWallMesh', () => {
    it('returns a THREE.Mesh for a horizontal wall', () => {
      const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 };
      const mesh = GeometryFactory.createWallMesh(wall, 40);
      expect(mesh).toBeDefined();
      expect(mesh.isMesh).toBe(true);
    });

    it('positions the mesh at the wall midpoint on the XZ plane', () => {
      const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 };
      const mesh = GeometryFactory.createWallMesh(wall, 40);
      // Midpoint of wall: (50, 0) in 2D → (50, wallHeight/2, 0) in 3D
      expect(mesh.position.x).toBeCloseTo(50);
      expect(mesh.position.y).toBeCloseTo(20); // half of wall height
      expect(mesh.position.z).toBeCloseTo(0);
    });

    it('creates geometry with correct dimensions', () => {
      const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 };
      const mesh = GeometryFactory.createWallMesh(wall, 40);
      mesh.geometry.computeBoundingBox();
      const box = mesh.geometry.boundingBox!;
      const size = box.getSize(new (await import('three')).Vector3());
      // Wall length=100, thickness=10, height=40
      expect(size.x).toBeCloseTo(100, 0);
      expect(size.y).toBeCloseTo(40, 0);
      expect(size.z).toBeCloseTo(10, 0);
    });

    it('handles diagonal walls correctly', () => {
      const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 100, thickness: 10 };
      const mesh = GeometryFactory.createWallMesh(wall, 40);
      expect(mesh).toBeDefined();
      // Midpoint should be at (50, 20, 50) in 3D space
      expect(mesh.position.x).toBeCloseTo(50);
      expect(mesh.position.z).toBeCloseTo(50);
    });

    it('stores the wall id in mesh userData', () => {
      const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 };
      const mesh = GeometryFactory.createWallMesh(wall, 40);
      expect(mesh.userData.id).toBe('w1');
      expect(mesh.userData.type).toBe('wall');
    });
  });
});
```

Note: The bounding box test above uses a dynamic import. Rewrite it to use a static import:

```ts
import { Vector3 } from 'three';
// ...
const size = box.getSize(new Vector3());
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: FAIL — module not found

**Step 3: Implement wall geometry creation**

Create `src/core/GeometryFactory.ts`:

- `createWallMesh(wall: WallData, wallHeight: number): THREE.Mesh`
  - Compute wall length from `(x1,y1)→(x2,y2)`
  - Compute wall angle: `Math.atan2(y2-y1, x2-x1)`
  - Create `BoxGeometry(length, wallHeight, thickness)`
  - Apply `MeshLambertMaterial({ color: 0x1A1A1A })`
  - Position at midpoint: `((x1+x2)/2, wallHeight/2, (y1+y2)/2)` — note 2D y maps to 3D z
  - Rotate around Y by `-angle` (negative because Three.js Y-rotation is clockwise when viewed from above)
  - Set `mesh.userData = { id: wall.id, type: 'wall' }`

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/GeometryFactory.ts src/core/GeometryFactory.test.ts
git commit -m "feat: add GeometryFactory with wall mesh creation"
```

---

### Task 4: GeometryFactory — furniture geometry

Extend `GeometryFactory` with furniture mesh creation.

**Files:**
- Modify: `src/core/GeometryFactory.ts`
- Modify: `src/core/GeometryFactory.test.ts`

**Step 1: Write failing tests for furniture geometry**

Add to `src/core/GeometryFactory.test.ts`:

```ts
describe('createFurnitureMesh', () => {
  it('creates a box mesh for rectangle furniture', () => {
    const data = { id: 'f1', typeId: 'desk', x: 100, y: 100, rotation: 0, width: 60, height: 30 };
    const mesh = GeometryFactory.createFurnitureMesh(data, 'rectangle', 15);
    expect(mesh.isMesh).toBe(true);
    expect(mesh.userData.id).toBe('f1');
    expect(mesh.userData.type).toBe('furniture');
  });

  it('creates a cylinder mesh for circle furniture', () => {
    const data = { id: 'f2', typeId: 'stool', x: 50, y: 50, rotation: 0, width: 30, height: 30 };
    const mesh = GeometryFactory.createFurnitureMesh(data, 'circle', 15);
    expect(mesh.isMesh).toBe(true);
  });

  it('creates a scaled cylinder for ellipse furniture', () => {
    const data = { id: 'f3', typeId: 'rug', x: 0, y: 0, rotation: 0, width: 80, height: 50 };
    const mesh = GeometryFactory.createFurnitureMesh(data, 'ellipse', 15);
    expect(mesh.isMesh).toBe(true);
  });

  it('positions furniture at (x, furnitureHeight/2, y)', () => {
    const data = { id: 'f1', typeId: 'desk', x: 100, y: 200, rotation: 0, width: 60, height: 30 };
    const mesh = GeometryFactory.createFurnitureMesh(data, 'rectangle', 15);
    expect(mesh.position.x).toBeCloseTo(100);
    expect(mesh.position.y).toBeCloseTo(7.5); // furnitureHeight / 2
    expect(mesh.position.z).toBeCloseTo(200); // 2D y → 3D z
  });

  it('applies rotation around the Y axis', () => {
    const data = { id: 'f1', typeId: 'desk', x: 0, y: 0, rotation: Math.PI / 4, width: 60, height: 30 };
    const mesh = GeometryFactory.createFurnitureMesh(data, 'rectangle', 15);
    expect(mesh.rotation.y).toBeCloseTo(-Math.PI / 4);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: FAIL — createFurnitureMesh not found

**Step 3: Implement furniture geometry**

Add to `src/core/GeometryFactory.ts`:

- `createFurnitureMesh(data: FurnitureItemData, shape: string, furnitureHeight: number): THREE.Mesh`
  - `rectangle`: `BoxGeometry(width, furnitureHeight, height)` with `MeshLambertMaterial({ color: 0xE8E8E8 })`
  - `circle`: `CylinderGeometry(radius, radius, furnitureHeight, 32)` where `radius = Math.min(width, height) / 2`
  - `ellipse`: `CylinderGeometry(1, 1, furnitureHeight, 32)` then `mesh.scale.set(width/2, 1, height/2)`
  - Position at `(x, furnitureHeight/2, y)` — note 2D y → 3D z
  - Rotate Y by `-rotation`
  - Set `mesh.userData = { id: data.id, type: 'furniture' }`

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/GeometryFactory.ts src/core/GeometryFactory.test.ts
git commit -m "feat: add furniture mesh creation to GeometryFactory"
```

---

### Task 5: GeometryFactory — opening geometry (wall splitting)

Add wall-splitting logic and opening geometry (door panels, window frames).

**Files:**
- Modify: `src/core/GeometryFactory.ts`
- Modify: `src/core/GeometryFactory.test.ts`

**Step 1: Write failing tests for wall splitting and opening geometry**

Add to `src/core/GeometryFactory.test.ts`:

```ts
import type { WallData, OpeningData } from '../api/types';

describe('createWallWithOpenings', () => {
  it('returns a single wall mesh when there are no openings', () => {
    const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 };
    const group = GeometryFactory.createWallWithOpenings(wall, [], 40);
    // Should have exactly 1 child (the full wall)
    expect(group.children.length).toBe(1);
  });

  it('splits wall into segments around a door opening', () => {
    const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 };
    const door: OpeningData = { id: 'o1', wallId: 'w1', type: 'door', position: 0.5, width: 40, direction: 1 };
    const group = GeometryFactory.createWallWithOpenings(wall, [door], 40);
    // Should have wall segments + door panel mesh
    expect(group.children.length).toBeGreaterThan(1);
  });

  it('splits wall into segments around a window opening', () => {
    const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 200, y2: 0, thickness: 10 };
    const window: OpeningData = { id: 'o2', wallId: 'w1', type: 'window', position: 0.5, width: 40 };
    const group = GeometryFactory.createWallWithOpenings(wall, [window], 40);
    expect(group.children.length).toBeGreaterThan(1);
  });

  it('handles multiple openings on a single wall', () => {
    const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 300, y2: 0, thickness: 10 };
    const openings: OpeningData[] = [
      { id: 'o1', wallId: 'w1', type: 'door', position: 0.25, width: 40, direction: 1 },
      { id: 'o2', wallId: 'w1', type: 'window', position: 0.75, width: 40 },
    ];
    const group = GeometryFactory.createWallWithOpenings(wall, openings, 40);
    // 3 wall segments + 2 opening meshes = at least 5
    expect(group.children.length).toBeGreaterThanOrEqual(3);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: FAIL — createWallWithOpenings not found

**Step 3: Implement wall splitting and opening geometry**

Add to `src/core/GeometryFactory.ts`:

- `createWallWithOpenings(wall: WallData, openings: OpeningData[], wallHeight: number): THREE.Group`
  - Sort openings by position along wall
  - For each opening, compute the start/end position in wall-length units (position * wallLength ± width/2)
  - Split the wall into sub-segments: `[0, opening1Start], [opening1End, opening2Start], ..., [lastOpeningEnd, wallLength]`
  - For each sub-segment, create a wall box mesh (like `createWallMesh` but for a sub-portion)
  - For doors: create a thin box (`width × wallHeight × 2`) angled slightly based on `direction`, positioned in the gap
  - For windows: create a wall segment below the window (lower 30% of wall height), and a thin frame across the gap at mid-height
  - Group everything in a `THREE.Group` with `userData = { id: wall.id, type: 'wall' }`

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/GeometryFactory.ts src/core/GeometryFactory.test.ts
git commit -m "feat: add wall splitting and opening geometry to GeometryFactory"
```

---

### Task 6: GeometryFactory — selection, hover, preview, grid, and label helpers

Add helper methods for selection overlays, hover highlights, tool previews, grid texture, and furniture labels.

**Files:**
- Modify: `src/core/GeometryFactory.ts`
- Modify: `src/core/GeometryFactory.test.ts`

**Step 1: Write failing tests**

Add to `src/core/GeometryFactory.test.ts`:

```ts
describe('createSelectionOutline', () => {
  it('returns a THREE.Group with edges and handles for furniture', () => {
    const data = { id: 'f1', typeId: 'desk', x: 100, y: 100, rotation: 0, width: 60, height: 30 };
    const group = GeometryFactory.createFurnitureSelection(data, 'rectangle', 15);
    expect(group.children.length).toBeGreaterThan(0);
  });
});

describe('createWallSelection', () => {
  it('returns a transparent overlay mesh', () => {
    const wall: WallData = { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 };
    const mesh = GeometryFactory.createWallSelection(wall, 40);
    expect(mesh).toBeDefined();
  });
});

describe('createGridPlane', () => {
  it('returns a mesh with a repeating grid texture', () => {
    const mesh = GeometryFactory.createGridPlane(10, 2000);
    expect(mesh.isMesh).toBe(true);
  });
});

describe('createFurnitureLabel', () => {
  it('returns a THREE.Sprite', () => {
    const sprite = GeometryFactory.createFurnitureLabel('Desk', 100, 200, 15);
    expect(sprite.isSprite).toBe(true);
  });
});

describe('createToolPreview', () => {
  it('creates a ghost wall preview for line type', () => {
    const preview = { type: 'line' as const, data: { x1: 0, y1: 0, x2: 100, y2: 0 } };
    const obj = GeometryFactory.createToolPreview(preview, 40);
    expect(obj).toBeDefined();
  });

  it('creates a ghost shape preview for shape type', () => {
    const preview = { type: 'shape' as const, data: { x: 50, y: 50, width: 40, height: 40, shape: 'rectangle' } };
    const obj = GeometryFactory.createToolPreview(preview, 15);
    expect(obj).toBeDefined();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: FAIL — methods not found

**Step 3: Implement the helper methods**

Add to `src/core/GeometryFactory.ts`:

- `createFurnitureSelection(data, shape, furnitureHeight)`: Create `EdgesGeometry` + `LineSegments` in blue (#2196F3), add 4 small `BoxGeometry` handle cubes at ground corners, add rotation handle (sphere + line) above. Return `THREE.Group`.
- `createWallSelection(wall, wallHeight)`: Same geometry as wall mesh but with `MeshBasicMaterial({ color: 0x2196F3, transparent: true, opacity: 0.4 })`.
- `createGridPlane(gridSize, extent)`: Create a `PlaneGeometry(extent, extent)` rotated to lie flat on XZ, with a `CanvasTexture` created from an offscreen canvas that draws dots at `gridSize` intervals.
- `createFurnitureLabel(text, x, y, furnitureHeight)`: Create a `CanvasTexture` with the label text, apply to `SpriteMaterial`, create `THREE.Sprite`, position at `(x, furnitureHeight + 2, y)`.
- `createToolPreview(preview, height)`: Match on `preview.type`, create ghost geometry with transparent material (`opacity: 0.5`).

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/GeometryFactory.ts src/core/GeometryFactory.test.ts
git commit -m "feat: add selection, grid, label, and preview helpers to GeometryFactory"
```

---

### Task 7: Create FloorDetector

Computes enclosed floor polygons from wall segments.

**Files:**
- Create: `src/core/FloorDetector.ts`
- Create: `src/core/FloorDetector.test.ts`

**Step 1: Write failing tests**

Create `src/core/FloorDetector.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { FloorDetector } from './FloorDetector';
import type { WallData } from '../api/types';

describe('FloorDetector', () => {
  it('returns empty array for no walls', () => {
    const polygons = FloorDetector.detectFloors([]);
    expect(polygons).toEqual([]);
  });

  it('returns empty array for a single wall (no enclosure)', () => {
    const walls: WallData[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 },
    ];
    const polygons = FloorDetector.detectFloors(walls);
    expect(polygons).toEqual([]);
  });

  it('detects a single rectangular room from 4 walls', () => {
    const walls: WallData[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 },
      { id: 'w3', x1: 100, y1: 80, x2: 0, y2: 80, thickness: 10 },
      { id: 'w4', x1: 0, y1: 80, x2: 0, y2: 0, thickness: 10 },
    ];
    const polygons = FloorDetector.detectFloors(walls);
    expect(polygons.length).toBe(1);
    expect(polygons[0].length).toBe(4);
  });

  it('detects two adjacent rooms sharing a wall', () => {
    // Two rooms side by side:
    // Room 1: (0,0)-(100,0)-(100,80)-(0,80)
    // Room 2: (100,0)-(200,0)-(200,80)-(100,80)
    const walls: WallData[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 },
      { id: 'w2', x1: 100, y1: 0, x2: 200, y2: 0, thickness: 10 },
      { id: 'w3', x1: 200, y1: 0, x2: 200, y2: 80, thickness: 10 },
      { id: 'w4', x1: 200, y1: 80, x2: 100, y2: 80, thickness: 10 },
      { id: 'w5', x1: 100, y1: 80, x2: 0, y2: 80, thickness: 10 },
      { id: 'w6', x1: 0, y1: 80, x2: 0, y2: 0, thickness: 10 },
      { id: 'w7', x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 }, // shared wall
    ];
    const polygons = FloorDetector.detectFloors(walls);
    expect(polygons.length).toBe(2);
  });

  it('handles L-shaped rooms', () => {
    // L-shape: 6 vertices forming one enclosed polygon
    const walls: WallData[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 50, thickness: 10 },
      { id: 'w3', x1: 100, y1: 50, x2: 50, y2: 50, thickness: 10 },
      { id: 'w4', x1: 50, y1: 50, x2: 50, y2: 100, thickness: 10 },
      { id: 'w5', x1: 50, y1: 100, x2: 0, y2: 100, thickness: 10 },
      { id: 'w6', x1: 0, y1: 100, x2: 0, y2: 0, thickness: 10 },
    ];
    const polygons = FloorDetector.detectFloors(walls);
    expect(polygons.length).toBe(1);
    expect(polygons[0].length).toBe(6);
  });

  it('returns Point[] arrays (each point has x and y)', () => {
    const walls: WallData[] = [
      { id: 'w1', x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 },
      { id: 'w2', x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 },
      { id: 'w3', x1: 100, y1: 80, x2: 0, y2: 80, thickness: 10 },
      { id: 'w4', x1: 0, y1: 80, x2: 0, y2: 0, thickness: 10 },
    ];
    const polygons = FloorDetector.detectFloors(walls);
    for (const poly of polygons) {
      for (const pt of poly) {
        expect(typeof pt.x).toBe('number');
        expect(typeof pt.y).toBe('number');
      }
    }
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/FloorDetector.test.ts`
Expected: FAIL — module not found

**Step 3: Implement FloorDetector**

Create `src/core/FloorDetector.ts`:

Algorithm:
1. Build a planar graph: round endpoints to a tolerance (e.g., 0.5 units) to merge near-coincident vertices, create adjacency lists
2. For each edge, find all minimal faces by traversing the graph using the "next edge by smallest angle" rule:
   - For each directed edge (u→v), sort all edges leaving v by angle from the v→u direction (clockwise)
   - The next edge in the face is the first edge in that sorted order (leftmost turn)
3. Traverse until returning to the starting edge — this gives one face polygon
4. Collect all unique faces, discard the unbounded outer face (the one with the largest area or negative signed area)
5. Return each face as `Point[]`

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/FloorDetector.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/FloorDetector.ts src/core/FloorDetector.test.ts
git commit -m "feat: add FloorDetector for computing enclosed floor polygons"
```

---

### Task 8: GeometryFactory — floor polygon geometry

Add floor mesh creation from detected polygons.

**Files:**
- Modify: `src/core/GeometryFactory.ts`
- Modify: `src/core/GeometryFactory.test.ts`

**Step 1: Write failing test**

Add to `src/core/GeometryFactory.test.ts`:

```ts
describe('createFloorMesh', () => {
  it('creates a flat mesh from a polygon', () => {
    const polygon = [
      { x: 0, y: 0 },
      { x: 100, y: 0 },
      { x: 100, y: 80 },
      { x: 0, y: 80 },
    ];
    const mesh = GeometryFactory.createFloorMesh(polygon);
    expect(mesh.isMesh).toBe(true);
    // Floor should be at y=0 in Three.js space
    expect(mesh.position.y).toBeCloseTo(0);
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: FAIL — createFloorMesh not found

**Step 3: Implement floor mesh creation**

Add to `src/core/GeometryFactory.ts`:

- `createFloorMesh(polygon: Point[]): THREE.Mesh`
  - Create `THREE.Shape` from the polygon points (mapping 2D x,y to Shape's x,y)
  - Create `ShapeGeometry(shape)`
  - Rotate the geometry -90° around X so it lies flat on the XZ plane (ShapeGeometry is created in XY by default)
  - Apply `MeshLambertMaterial({ color: 0xF5F5F5 })`
  - Position at y=0.01 (tiny offset above true 0 to avoid z-fighting with other floor-level geometry)

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/GeometryFactory.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/GeometryFactory.ts src/core/GeometryFactory.test.ts
git commit -m "feat: add floor polygon mesh creation to GeometryFactory"
```

---

### Task 9: Create SceneRenderer

The SceneRenderer manages the Three.js scene graph with layer groups and rebuilds meshes from floor plan data.

**Files:**
- Create: `src/core/SceneRenderer.ts`
- Create: `src/core/SceneRenderer.test.ts`

**Step 1: Write failing tests**

Create `src/core/SceneRenderer.test.ts`:

```ts
import { describe, it, expect, beforeEach } from 'vitest';
import { SceneRenderer } from './SceneRenderer';
import { FloorPlan } from '../model/FloorPlan';
import { FurnitureType } from '../model/FurnitureType';
import type { RenderState } from './SceneRenderer';

function defaultRenderState(overrides?: Partial<RenderState>): RenderState {
  return {
    showGrid: false,
    selectedId: null,
    selectedType: null,
    hoveredId: null,
    toolPreview: null,
    mode: 'edit',
    gridSize: 10,
    ...overrides,
  };
}

describe('SceneRenderer', () => {
  let sceneRenderer: SceneRenderer;
  let typeRegistry: Map<string, FurnitureType>;

  beforeEach(() => {
    sceneRenderer = new SceneRenderer({ wallHeight: 40, furnitureHeight: 15 });
    typeRegistry = new Map();
  });

  it('can be constructed', () => {
    expect(sceneRenderer).toBeDefined();
  });

  it('exposes the Three.js scene', () => {
    expect(sceneRenderer.getScene()).toBeDefined();
    expect(sceneRenderer.getScene().isScene).toBe(true);
  });

  it('syncs an empty plan without errors', () => {
    const plan = FloorPlan.create();
    const state = defaultRenderState();
    expect(() => {
      sceneRenderer.sync(plan, state, typeRegistry);
    }).not.toThrow();
  });

  it('creates wall meshes when plan has walls', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const state = defaultRenderState();
    sceneRenderer.sync(plan, state, typeRegistry);

    const scene = sceneRenderer.getScene();
    // Should have layer groups; wall group should have children
    const wallGroup = scene.getObjectByName('WallGroup');
    expect(wallGroup).toBeDefined();
    expect(wallGroup!.children.length).toBeGreaterThan(0);
  });

  it('creates furniture meshes when plan has furniture', () => {
    const plan = FloorPlan.create();
    typeRegistry.set('desk', new FurnitureType({
      id: 'desk', label: 'Desk', shape: 'rectangle', defaultWidth: 60, defaultHeight: 30,
    }));
    plan.addFurniture({ typeId: 'desk', x: 100, y: 100, rotation: 0, width: 60, height: 30 });
    const state = defaultRenderState();
    sceneRenderer.sync(plan, state, typeRegistry);

    const furnitureGroup = sceneRenderer.getScene().getObjectByName('FurnitureGroup');
    expect(furnitureGroup).toBeDefined();
    expect(furnitureGroup!.children.length).toBeGreaterThan(0);
  });

  it('creates floor meshes for enclosed rooms', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    plan.addWall({ x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 });
    plan.addWall({ x1: 100, y1: 80, x2: 0, y2: 80, thickness: 10 });
    plan.addWall({ x1: 0, y1: 80, x2: 0, y2: 0, thickness: 10 });
    const state = defaultRenderState();
    sceneRenderer.sync(plan, state, typeRegistry);

    const floorGroup = sceneRenderer.getScene().getObjectByName('FloorGroup');
    expect(floorGroup).toBeDefined();
    expect(floorGroup!.children.length).toBeGreaterThan(0);
  });

  it('properly disposes old meshes on re-sync', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    const state = defaultRenderState();
    sceneRenderer.sync(plan, state, typeRegistry);

    // Add another wall and re-sync
    plan.addWall({ x1: 100, y1: 0, x2: 100, y2: 80, thickness: 10 });
    sceneRenderer.sync(plan, state, typeRegistry);

    const wallGroup = sceneRenderer.getScene().getObjectByName('WallGroup');
    // Should now have 2 wall meshes (or groups)
    expect(wallGroup!.children.length).toBe(2);
  });

  it('disposes all resources on destroy', () => {
    const plan = FloorPlan.create();
    plan.addWall({ x1: 0, y1: 0, x2: 100, y2: 0, thickness: 10 });
    sceneRenderer.sync(plan, defaultRenderState(), typeRegistry);
    expect(() => sceneRenderer.destroy()).not.toThrow();
  });
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/core/SceneRenderer.test.ts`
Expected: FAIL — module not found

**Step 3: Implement SceneRenderer**

Create `src/core/SceneRenderer.ts`:

```
class SceneRenderer:
  - scene: THREE.Scene
  - Layer groups: FloorGroup, WallGroup, OpeningGroup, FurnitureGroup, SelectionGroup, GridGroup, PreviewGroup (all THREE.Group, named)
  - Lights: AmbientLight(0xffffff, 0.7), DirectionalLight(0xffffff, 0.4) positioned high above

  constructor(config: { wallHeight: number, furnitureHeight: number }):
    - Create scene, add lights, create and add all named groups

  sync(plan: FloorPlan, state: RenderState, typeRegistry):
    - Clear and rebuild WallGroup: for each wall, get its openings, call GeometryFactory.createWallWithOpenings()
    - Clear and rebuild FurnitureGroup: for each furniture item, call GeometryFactory.createFurnitureMesh() + createFurnitureLabel()
    - Clear and rebuild FloorGroup: call FloorDetector.detectFloors(wallData), then createFloorMesh for each polygon
    - Clear and rebuild SelectionGroup based on state.selectedId/selectedType
    - Clear and rebuild PreviewGroup based on state.toolPreview
    - Clear and rebuild GridGroup based on state.showGrid

  Helper: clearGroup(group) — dispose geometries & materials of all children, then remove them

  getScene(): THREE.Scene
  destroy(): dispose everything
```

Export `RenderState` type from this file (same shape as current `Renderer.ts`'s RenderState).

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/SceneRenderer.test.ts`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/SceneRenderer.ts src/core/SceneRenderer.test.ts
git commit -m "feat: add SceneRenderer with Three.js scene graph management"
```

---

### Task 10: Create RaycastHitTester

Replaces HitTester. Projects screen clicks onto the floor plane, then reuses existing 2D geometry checks.

**Files:**
- Create: `src/core/RaycastHitTester.ts`
- Create: `src/core/RaycastHitTester.test.ts`

**Step 1: Write failing tests**

Create `src/core/RaycastHitTester.test.ts`. The `RaycastHitTester` wraps the existing `HitTester` logic — it takes a world 2D point (already converted by camera.screenToWorld) and does the same hit testing. The key change is that the Engine now calls `camera.screenToWorld()` to get the floor-plane point and passes it to the hit tester, same as before. So `RaycastHitTester` can simply delegate to the existing `HitTester` internals.

Actually, looking at the code more carefully: the current `HitTester` already works with 2D world points. Since `IsometricCamera.screenToWorld()` returns 2D points on the floor plane, the existing `HitTester` can be **reused as-is**. No new hit tester class is needed.

**Skip this task** — the existing `HitTester` works unchanged because:
1. `IsometricCamera.screenToWorld()` returns `Point {x, y}` on the floor plane
2. All tools pass this 2D point to hit tester methods
3. Hit tester checks 2D geometry containment — same logic regardless of camera type

**Step 2: Commit a note**

No code changes needed. Document in commit message.

```bash
git commit --allow-empty -m "note: existing HitTester works unchanged with new IsometricCamera"
```

---

### Task 11: Update Engine to use Three.js components

Replace Canvas 2D rendering with Three.js in the Engine.

**Files:**
- Modify: `src/core/Engine.ts`

**Step 1: Refactor Engine constructor**

Key changes:
- Remove: `canvas.getContext('2d')`, `this.ctx`, `Renderer` import
- Add: `THREE.WebGLRenderer`, `SceneRenderer`, `IsometricCamera`
- The Engine creates a `WebGLRenderer` instead of getting a 2D context
- DOM element: `webglRenderer.domElement` (a canvas) replaces the manually created canvas
- Sync canvas size → update `webglRenderer.setSize()` and `isometricCamera.resize()`

```
constructor changes:
  - this.webglRenderer = new THREE.WebGLRenderer({ antialias: true })
  - this.webglRenderer.setPixelRatio(window.devicePixelRatio)
  - this.webglRenderer.setClearColor(0xFFFFFF)
  - this.canvas = this.webglRenderer.domElement (use this for event listeners)
  - this.isometricCamera = new IsometricCamera(width, height)
  - this.sceneRenderer = new SceneRenderer({ wallHeight: 40, furnitureHeight: 15 })
  - Replace this.camera = new Camera() with this.isometricCamera
  - Keep this.hitTester = new HitTester(this.plan, this.typeRegistry) as-is
```

**Step 2: Update getWorldPoint to use IsometricCamera**

```ts
private getWorldPoint(e: MouseEvent): Point {
  return this.isometricCamera.screenToWorld({ x: e.offsetX, y: e.offsetY });
}
```

**Step 3: Update handleWheel to use IsometricCamera**

```ts
private handleWheel(e: WheelEvent): void {
  e.preventDefault();
  const factor = e.deltaY > 0 ? 0.9 : 1.1;
  this.isometricCamera.zoomAt(factor, { x: e.offsetX, y: e.offsetY });
  this.dirty = true;
}
```

**Step 4: Update render loop**

```ts
private startRenderLoop(): void {
  const loop = () => {
    if (this.dirty) {
      const state = this.buildRenderState();
      this.sceneRenderer.sync(this.plan, state, this.typeRegistry);
      this.webglRenderer.render(
        this.sceneRenderer.getScene(),
        this.isometricCamera.getThreeCamera(),
      );
      this.dirty = false;
    }
    this.animFrameId = requestAnimationFrame(loop);
  };
  this.animFrameId = requestAnimationFrame(loop);
}
```

**Step 5: Update syncCanvasSize**

```ts
private syncCanvasSize(): void {
  const rect = this.container.getBoundingClientRect();
  this.webglRenderer.setSize(rect.width, rect.height);
  this.isometricCamera.resize(rect.width, rect.height);
}
```

**Step 6: Update zoomToFit**

Replace `this.camera.fitToContent(...)` with `this.isometricCamera.fitToContent(...)`.

**Step 7: Update destroy**

```ts
destroy(): void {
  if (this.animFrameId !== null) cancelAnimationFrame(this.animFrameId);
  // Remove listeners...
  this.resizeObserver.disconnect();
  this.sceneRenderer.destroy();
  this.webglRenderer.dispose();
  if (this.webglRenderer.domElement.parentNode) {
    this.webglRenderer.domElement.parentNode.removeChild(this.webglRenderer.domElement);
  }
}
```

**Step 8: Update buildRenderState**

Keep the same `RenderState` shape. Import `RenderState` from `SceneRenderer` instead of `Renderer`.

**Step 9: Verify build compiles**

Run: `npx tsc --noEmit`
Expected: No type errors

**Step 10: Commit**

```bash
git add src/core/Engine.ts
git commit -m "feat: replace Canvas 2D with Three.js WebGLRenderer in Engine"
```

---

### Task 12: Add pan support to Engine for isometric view

Currently pan is handled implicitly via the Camera in the 2D version. In isometric, we need explicit middle-mouse / right-click drag panning.

**Files:**
- Modify: `src/core/Engine.ts`

**Step 1: Add pan state tracking**

Add to Engine:
```ts
private isPanning = false;
private lastPanPoint: { x: number; y: number } | null = null;
```

**Step 2: Update handleMouseDown for pan**

```ts
private handleMouseDown(e: MouseEvent): void {
  // Middle mouse or right click → start pan
  if (e.button === 1 || e.button === 2) {
    this.isPanning = true;
    this.lastPanPoint = { x: e.offsetX, y: e.offsetY };
    return;
  }
  // ... existing left-click handling
}
```

**Step 3: Update handleMouseMove for pan**

```ts
private handleMouseMove(e: MouseEvent): void {
  if (this.isPanning && this.lastPanPoint) {
    const dx = e.offsetX - this.lastPanPoint.x;
    const dy = e.offsetY - this.lastPanPoint.y;
    this.isometricCamera.pan(dx, dy);
    this.lastPanPoint = { x: e.offsetX, y: e.offsetY };
    this.dirty = true;
    return;
  }
  // ... existing mouse move handling
}
```

**Step 4: Update handleMouseUp for pan**

```ts
private handleMouseUp(e: MouseEvent): void {
  if (this.isPanning) {
    this.isPanning = false;
    this.lastPanPoint = null;
    return;
  }
  // ... existing mouse up handling
}
```

**Step 5: Commit**

```bash
git add src/core/Engine.ts
git commit -m "feat: add middle-mouse/right-click pan support for isometric view"
```

---

### Task 13: Update public API types

Add new optional configuration fields.

**Files:**
- Modify: `src/api/types.ts`

**Step 1: Add wallHeight and furnitureHeight to FloorPlannerOptions**

```ts
export interface FloorPlannerOptions {
  mode?: FloorPlannerMode;
  snap?: SnapOptions;
  selectableTypes?: string[];
  maxHistoryDepth?: number;
  shortcuts?: ShortcutMap;
  wallHeight?: number;       // default: 40
  furnitureHeight?: number;  // default: 15
}
```

**Step 2: Thread these through Engine constructor**

In `src/core/Engine.ts`, read `wallHeight` and `furnitureHeight` from resolved options and pass to `SceneRenderer`.

**Step 3: Commit**

```bash
git add src/api/types.ts src/core/Engine.ts
git commit -m "feat: add wallHeight and furnitureHeight config options"
```

---

### Task 14: Update existing tests

Some tests reference the old `Renderer` and `Camera` directly. Update them.

**Files:**
- Modify: `src/core/Renderer.test.ts` — remove or repurpose (the old Renderer is no longer used)
- Modify: `src/core/Camera.test.ts` — keep as-is (Camera class still exists, just not used by Engine)

**Step 1: Remove or archive Renderer.test.ts**

The old `Renderer` class is replaced by `SceneRenderer`. Delete `src/core/Renderer.test.ts` since the old `Renderer` is no longer used. The `SceneRenderer.test.ts` covers the same scenarios.

Alternatively, if you want to keep the old Renderer around for potential 2D fallback, keep the tests. For now, delete.

**Step 2: Run all tests**

Run: `npm run test:run`
Expected: All tests pass. If any fail due to missing imports of old Camera/Renderer, fix them.

**Step 3: Commit**

```bash
git add -A
git commit -m "chore: update tests for Three.js renderer migration"
```

---

### Task 15: Update playground

Update the playground to work with the new isometric view.

**Files:**
- Modify: `playground/index.html` — update description text if any
- Modify: `playground/main.ts` — no changes needed (public API is unchanged)

**Step 1: Verify playground loads**

Run: `npm run dev`
Expected: The playground should open and show the isometric 3D view. Test:
- Draw walls (should appear as 3D extruded boxes)
- Place furniture (should appear as 3D boxes/cylinders)
- Add doors/windows (should show gaps in walls with indicators)
- Select/move/resize furniture
- Pan (middle-mouse drag) and zoom (scroll)
- Undo/redo

**Step 2: Fix any visual issues discovered during manual testing**

Common issues to watch for:
- Camera angle might need adjustment
- Material colors might look different under Lambert lighting vs flat 2D
- Grid might need size/opacity tuning
- Selection handles might be too small or in wrong positions

**Step 3: Commit any playground fixes**

```bash
git add -A
git commit -m "fix: tune visual appearance in playground"
```

---

### Task 16: Clean up old Renderer and Camera files

**Files:**
- Delete: `src/core/Renderer.ts` (replaced by SceneRenderer)
- Keep: `src/core/Camera.ts` (may still be useful as reference, but remove if no imports)

**Step 1: Check for remaining imports of old Renderer**

Run: `grep -r "from.*Renderer" src/ --include="*.ts" | grep -v "SceneRenderer" | grep -v ".test.ts" | grep -v "node_modules"`

If no imports remain, delete the file.

**Step 2: Check for remaining imports of old Camera**

Same check. If Camera is no longer imported anywhere, delete it and `Camera.test.ts`.

**Step 3: Run build and tests**

Run: `npm run build && npm run test:run`
Expected: Build succeeds, all tests pass.

**Step 4: Commit**

```bash
git add -A
git commit -m "chore: remove unused 2D Renderer and Camera classes"
```

---

### Task 17: Version bump and package.json updates

**Files:**
- Modify: `package.json`

**Step 1: Bump version to 2.0.0**

Update `"version": "1.0.0"` → `"version": "2.0.0"`.

**Step 2: Update description and keywords**

```json
"description": "Interactive isometric 3D floor-plan editor — draw walls, place doors/windows and furniture with Three.js rendering",
"keywords": [
  "floor-plan",
  "floor-planner",
  "3d",
  "isometric",
  "three.js",
  "editor",
  "architecture",
  "drawing"
],
```

**Step 3: Commit**

```bash
git add package.json
git commit -m "chore: bump version to 2.0.0 for isometric 3D release"
```

---

### Task 18: Final verification

**Step 1: Run full test suite**

Run: `npm run test:run`
Expected: All tests pass.

**Step 2: Run build**

Run: `npm run build`
Expected: Build succeeds, dist/ contains floor-planner.mjs and floor-planner.umd.js.

**Step 3: Verify playground end-to-end**

Run: `npm run dev`

Manual checks:
- [ ] Isometric 3D view renders correctly
- [ ] Walls appear as extruded 3D boxes
- [ ] Floor polygons auto-detect and render
- [ ] Furniture appears as 3D shapes with labels
- [ ] Doors show as wall gaps with panels
- [ ] Windows show as wall gaps with frames
- [ ] Select tool works (click to select, drag to move)
- [ ] Resize handles work
- [ ] Rotation works
- [ ] Wall drawing tool works
- [ ] Furniture placement works
- [ ] Opening placement works
- [ ] Pan (middle mouse) works
- [ ] Zoom (scroll) works
- [ ] Undo/redo works
- [ ] Mode toggle (edit/view) works
- [ ] Grid shows/hides correctly
- [ ] Save/load from localStorage works
