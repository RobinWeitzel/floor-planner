# Isometric 3D View — Design Document

**Date:** 2026-03-09
**Status:** Approved

## Goal

Replace the 2D top-down Canvas renderer with a Three.js-based isometric 3D view. Full editing support (draw walls, place/move/resize/rotate furniture) directly in the isometric view. Flat colored visual style with cutaway walls.

## Architecture

### What changes

| Component | Current | New |
|-----------|---------|-----|
| `Renderer` | Canvas 2D layered drawing | `SceneRenderer` — Three.js scene graph with layer groups |
| `Camera` | 2D pan/zoom affine transform | `IsometricCamera` — OrthographicCamera at isometric angle, raycast-based screenToWorld |
| `HitTester` | 2D geometry checks | `RaycastHitTester` — projects screen clicks onto floor plane via raycaster, then delegates to existing geometry checks |
| `Engine` | Wires Canvas 2D components | Updated to wire Three.js components, WebGLRenderer |

### What stays the same

- All model classes (`FloorPlan`, `Wall`, `Opening`, `FurnitureItem`, `FurnitureType`)
- All editing tools (`SelectTool`, `WallTool`, `FurnitureTool`, `OpeningTool`)
- `SnapEngine`, `History`, `ToolManager`
- `EventBus`, `EditMode`, `ViewMode`
- Public API types, `FloorPlanner` facade, serialization format

### New modules

- `SceneRenderer` — builds and maintains a Three.js scene from floor plan data
- `IsometricCamera` — wraps Three.js OrthographicCamera, exposes same interface as current Camera
- `RaycastHitTester` — raycasts to floor plane, reuses existing 2D geometry checks
- `FloorDetector` — computes enclosed floor polygons from wall segment graph
- `GeometryFactory` — creates Three.js meshes for walls, floors, furniture, openings

## Scene Structure

```
Scene
├── AmbientLight
├── DirectionalLight (subtle, top-down)
├── FloorGroup
│   └── [Floor meshes — ShapeGeometry at y=0]
├── WallGroup
│   └── [Wall meshes — extruded boxes, split around openings]
├── OpeningGroup
│   └── [Door panels / window frames in wall gaps]
├── FurnitureGroup
│   └── [Extruded shapes — BoxGeometry, CylinderGeometry]
├── SelectionGroup
│   └── [EdgesGeometry outlines, handle cubes, rotation sphere]
├── GridGroup
│   └── [Grid texture on floor plane]
└── PreviewGroup
    └── [Ghost meshes for in-progress tool actions]
```

## Coordinate Mapping

- 2D world `(x, y)` → Three.js `(x, 0, y)` — floor plane is XZ, Y is vertical height
- Wall height: `40` world units (configurable)
- Furniture height: `15` world units (configurable)
- Floor: flat at `y = 0`

## Isometric Camera

- Three.js `OrthographicCamera` at 45° Y-rotation + ~35.264° X-tilt (true isometric)
- `screenToWorld(point)`: raycasts from screen position onto y=0 plane, returns 2D `(x, y)` — all tools use this unchanged
- `worldToScreen(point)`: projects world 2D point through camera to screen coords
- `pan(dx, dy)`: translates camera target along floor plane
- `zoomAt(factor, screenPoint)`: adjusts orthographic frustum, keeps world point stable
- `fitToContent(bounds, canvasW, canvasH)`: frames bounding box

All editing tools work without modification because they only use `screenToWorld` to convert mouse input to 2D floor-plane coordinates.

## Geometry Generation

### Walls

Each wall `(x1,y1)→(x2,y2)` with `thickness`:
1. Compute perpendicular rectangle on floor plane
2. Extrude to `wallHeight` using BoxGeometry with rotation
3. Wall joints: overlapping boxes (dark-on-dark overlap is visually fine)

### Openings (wall-splitting approach, no CSG dependency)

For each wall with openings:
1. Sort openings by position along wall
2. Split wall into sub-segments around each opening gap
3. Generate box mesh for each sub-segment
4. Doors: add thin panel mesh (angled based on `direction`) in the gap
5. Windows: add recessed frame mesh (two horizontal bars) in the gap, lower portion of wall below window remains solid

### Floor Polygons

`FloorDetector` algorithm:
1. Build planar graph from wall centerlines (endpoints as nodes, segments as edges)
2. Find all minimal enclosed cycles using angle-ordered adjacency traversal
3. Each cycle → `THREE.Shape` → `ShapeGeometry` at y=0
4. Unclosed areas produce no floor (acceptable behavior)

### Furniture

- `rectangle` → `BoxGeometry(width, furnitureHeight, height)` at `(x, 0, y)`, rotated around Y
- `circle` → `CylinderGeometry(radius, radius, furnitureHeight)` at `(x, 0, y)`
- `ellipse` → `CylinderGeometry` with non-uniform XZ scale
- Labels: `THREE.Sprite` with `CanvasTexture`, floating above top face

## Visual Style

Flat colored with `MeshLambertMaterial`:

| Element | Color |
|---------|-------|
| Walls | `#1A1A1A` |
| Floor | `#F5F5F5` |
| Furniture fill | `#E8E8E8` |
| Furniture stroke | `#666666` (edges) |
| Selection | `#2196F3` |
| Grid | `#DDDDDD` |
| Preview | `rgba(100, 100, 100, 0.5)` |

Lighting: ambient light + subtle directional light for face differentiation without harsh shadows.

## Selection & Visual Feedback

- **Selection outline:** `EdgesGeometry` + `LineSegments` in selection color around selected object
- **Resize handles:** Small `BoxGeometry` cubes at ground-level corners
- **Rotation handle:** Sphere above selected item connected by thin line
- **Wall selection:** Semi-transparent overlay mesh (selection color, alpha 0.4)
- **Hover:** Subtle edge outline at lower opacity
- **Tool previews:** Same geometry factories with transparent materials

## Scene Synchronization

Dirty-flag rebuild per layer group:
1. `Engine` sets `dirty = true` on any interaction
2. Render loop: if dirty, `SceneRenderer` checks which groups need rebuilding
3. Each group compares data hash/version — rebuild only if changed
4. Rebuild = dispose old meshes, create new from `GeometryFactory`
5. Selection/hover/preview groups rebuild every active frame (lightweight)
6. Proper `.dispose()` on all geometries and materials during rebuild and destroy

Render loop: `requestAnimationFrame`, skip if not dirty. `WebGLRenderer` with `antialias: true`.

## Dependencies

| Package | Type | Purpose |
|---------|------|---------|
| `three` | peer dependency | Core 3D engine |
| `@types/three` | dev dependency | TypeScript definitions |

No other new dependencies. Library's own bundle stays lean — consumers bring their own Three.js.

## Public API Changes

- No breaking changes to `FloorPlanner`, types, events, or serialization
- New optional config fields in `FloorPlannerOptions`:
  - `wallHeight?: number` (default: 40)
  - `furnitureHeight?: number` (default: 15)
- Major version bump to **v2.0.0** (visual output changes completely)

## Grid

Grid dots rendered via a repeating `CanvasTexture` applied to a large floor plane mesh. More performant than individual point objects.
