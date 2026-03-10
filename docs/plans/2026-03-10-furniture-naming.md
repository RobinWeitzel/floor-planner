# Furniture Naming Implementation Plan

> **For Claude:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task.

**Goal:** Allow users to name individual furniture items, display names on canvas, and edit them inline via double-click.

**Architecture:** Add optional `name` field to `FurnitureItemData`, update renderer label logic, add `renameFurniture()` API method, and implement inline double-click rename via HTML input overlay positioned over the canvas. Engine handles the overlay directly since it has access to canvas, camera, plan, and hit-tester.

**Tech Stack:** TypeScript, Vitest, Canvas 2D API, HTML overlay for text input

---

### Task 1: Add `name` field to `FurnitureItemData` type

**Files:**
- Modify: `src/api/types.ts:41-51`

**Step 1: Write the failing test**

Add to `src/model/FloorPlan.test.ts` after the existing "merges partial updates" test (line ~183):

```typescript
it('plan.updateFurniture preserves name field', () => {
  const plan = FloorPlan.create();
  const item = plan.addFurniture(makeFurnitureData({ name: 'My Chair' }));
  const id = item.toData().id;

  expect(item.toData().name).toBe('My Chair');

  plan.updateFurniture(id, { x: 200 });

  const updated = plan.getFurniture().find(
    (f) => f.toData().id === id,
  );
  expect(updated!.toData().name).toBe('My Chair');
});
```

**Step 2: Run test to verify it fails**

Run: `npx vitest run src/model/FloorPlan.test.ts --reporter verbose`
Expected: TypeScript error — `name` doesn't exist on `FurnitureItemData`

**Step 3: Add `name` field to the type**

In `src/api/types.ts`, add `name?: string;` to `FurnitureItemData` between `height` and `selectable`:

```typescript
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
```

**Step 4: Run test to verify it passes**

Run: `npx vitest run src/model/FloorPlan.test.ts --reporter verbose`
Expected: All tests PASS (including the new one)

**Step 5: Commit**

```bash
git add src/api/types.ts src/model/FloorPlan.test.ts
git commit -m "feat: add name field to FurnitureItemData type"
```

---

### Task 2: Add serialization roundtrip test for name field

**Files:**
- Modify: `src/api/serialization.test.ts`

**Step 1: Write the failing test**

Add to `src/api/serialization.test.ts` after the "metadata survives round-trip" test (line ~138):

```typescript
it('furniture name survives round-trip', () => {
  const plan = FloorPlan.create();
  plan.addFurniture({
    typeId: 'table',
    x: 100,
    y: 100,
    rotation: 0,
    width: 80,
    height: 60,
    name: 'Kitchen Table',
  });

  const data = serialize(plan);
  const restored = deserialize(data);

  expect(restored.getFurniture()[0].toData().name).toBe('Kitchen Table');
});
```

**Step 2: Run test to verify it passes (should already pass — no code changes needed)**

Run: `npx vitest run src/api/serialization.test.ts --reporter verbose`
Expected: PASS — serialization works via `toData()`/`fromData()` which handle all fields automatically.

**Step 3: Commit**

```bash
git add src/api/serialization.test.ts
git commit -m "test: verify furniture name survives serialization roundtrip"
```

---

### Task 3: Update renderer to display name instead of type label

**Files:**
- Modify: `src/core/Renderer.ts:374-444`
- Test: `src/core/Renderer.test.ts`

**Step 1: Write the failing tests**

Add to `src/core/Renderer.test.ts` inside the `describe('furniture', ...)` block (after line ~307):

```typescript
it('displays furniture name instead of type label when name is set', () => {
  const plan = FloorPlan.create();
  plan.addFurniture({
    typeId: 'desk',
    x: 100,
    y: 100,
    rotation: 0,
    width: 60,
    height: 30,
    name: 'My Desk',
  });
  const deskType = new FurnitureType({
    id: 'desk',
    label: 'Desk',
    shape: 'rectangle',
    defaultWidth: 60,
    defaultHeight: 30,
  });
  typeRegistry.set('desk', deskType);

  const state = defaultRenderState();
  renderer.render(ctx, plan, camera, state, typeRegistry);

  const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
  const hasNameCall = fillTextCalls.some(
    (call: unknown[]) => call[0] === 'My Desk',
  );
  const hasLabelCall = fillTextCalls.some(
    (call: unknown[]) => call[0] === 'Desk',
  );
  expect(hasNameCall).toBe(true);
  expect(hasLabelCall).toBe(false);
});

it('falls back to type label when name is not set', () => {
  const plan = FloorPlan.create();
  plan.addFurniture({
    typeId: 'desk',
    x: 100,
    y: 100,
    rotation: 0,
    width: 60,
    height: 30,
  });
  const deskType = new FurnitureType({
    id: 'desk',
    label: 'Desk',
    shape: 'rectangle',
    defaultWidth: 60,
    defaultHeight: 30,
  });
  typeRegistry.set('desk', deskType);

  const state = defaultRenderState();
  renderer.render(ctx, plan, camera, state, typeRegistry);

  const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
  const hasLabelCall = fillTextCalls.some(
    (call: unknown[]) => call[0] === 'Desk',
  );
  expect(hasLabelCall).toBe(true);
});

it('falls back to type label when name is empty string', () => {
  const plan = FloorPlan.create();
  plan.addFurniture({
    typeId: 'desk',
    x: 100,
    y: 100,
    rotation: 0,
    width: 60,
    height: 30,
    name: '',
  });
  const deskType = new FurnitureType({
    id: 'desk',
    label: 'Desk',
    shape: 'rectangle',
    defaultWidth: 60,
    defaultHeight: 30,
  });
  typeRegistry.set('desk', deskType);

  const state = defaultRenderState();
  renderer.render(ctx, plan, camera, state, typeRegistry);

  const fillTextCalls = (ctx.fillText as ReturnType<typeof vi.fn>).mock.calls;
  const hasLabelCall = fillTextCalls.some(
    (call: unknown[]) => call[0] === 'Desk',
  );
  expect(hasLabelCall).toBe(true);
});
```

**Step 2: Run tests to verify they fail**

Run: `npx vitest run src/core/Renderer.test.ts --reporter verbose`
Expected: First test FAILS — "My Desk" not found in fillText calls (it currently always shows "Desk")

**Step 3: Update the renderer label logic**

In `src/core/Renderer.ts`, change line 383 from:

```typescript
const label = furnitureType?.label ?? fd.typeId;
```

to:

```typescript
const label = fd.name || furnitureType?.label ?? fd.typeId;
```

**Important:** This uses `||` (not `??`) so that empty string `""` also falls back to the type label.

**Step 4: Run tests to verify they pass**

Run: `npx vitest run src/core/Renderer.test.ts --reporter verbose`
Expected: All tests PASS

**Step 5: Commit**

```bash
git add src/core/Renderer.ts src/core/Renderer.test.ts
git commit -m "feat: display furniture name on canvas, fall back to type label"
```

---

### Task 4: Add `renameFurniture` method to Engine

**Files:**
- Modify: `src/core/Engine.ts`

**Step 1: Add the `renameFurniture` method to `Engine`**

Add after the `flipDoorDirection()` method (line ~319) in `src/core/Engine.ts`:

```typescript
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
```

**Step 2: Run all tests to ensure nothing is broken**

Run: `npx vitest run --reporter verbose`
Expected: All existing tests PASS

**Step 3: Commit**

```bash
git add src/core/Engine.ts
git commit -m "feat: add renameFurniture method to Engine"
```

---

### Task 5: Add `renameFurniture` method to FloorPlanner facade

**Files:**
- Modify: `src/api/FloorPlanner.ts`

**Step 1: Add the `renameFurniture` method to FloorPlanner**

Add after `flipDoorDirection()` (line ~140) in `src/api/FloorPlanner.ts`:

```typescript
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
```

**Step 2: Run all tests to ensure nothing is broken**

Run: `npx vitest run --reporter verbose`
Expected: All tests PASS

**Step 3: Commit**

```bash
git add src/api/FloorPlanner.ts
git commit -m "feat: add renameFurniture to public API"
```

---

### Task 6: Add double-click handler to Engine for inline rename

**Files:**
- Modify: `src/core/Engine.ts`

This is the most complex task. The Engine will:
1. Listen for `dblclick` on the canvas
2. Check if in edit mode with select tool active and furniture selected
3. Verify the double-click is on the selected furniture via hit testing
4. Create an HTML `<input>` overlay positioned at the furniture's screen location
5. Handle Enter (save), Escape (cancel), blur (save)

**Step 1: Add the `dblclick` event listener binding**

In `src/core/Engine.ts`, add to the event listener bindings section (around line 87):

```typescript
private readonly boundOnDoubleClick: (e: MouseEvent) => void;
```

In the constructor, after the `boundOnContextMenu` assignment (line ~193):

```typescript
this.boundOnDoubleClick = (e: MouseEvent) => this.handleDoubleClick(e);
```

After the contextmenu listener registration (line ~200):

```typescript
this.canvas.addEventListener('dblclick', this.boundOnDoubleClick);
```

In `destroy()`, after the contextmenu removeEventListener (line ~335):

```typescript
this.canvas.removeEventListener('dblclick', this.boundOnDoubleClick);
```

**Step 2: Add a field to track the active rename input**

Add to the state section of Engine (after `private dirty = true;`, line ~78):

```typescript
private renameInput: HTMLInputElement | null = null;
```

**Step 3: Add the `handleDoubleClick` method**

Add before the `// ---- Coordinate conversion` section (around line ~398):

```typescript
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
```

**Step 4: Add the `showRenameInput` method**

Add immediately after `handleDoubleClick`:

```typescript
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
```

**Step 5: Run all tests to ensure nothing is broken**

Run: `npx vitest run --reporter verbose`
Expected: All tests PASS

**Step 6: Commit**

```bash
git add src/core/Engine.ts
git commit -m "feat: add inline rename via double-click on selected furniture"
```

---

### Task 7: Run full test suite and verify

**Step 1: Run all tests**

Run: `npx vitest run --reporter verbose`
Expected: All tests PASS

**Step 2: Run type check**

Run: `npx tsc --noEmit`
Expected: No type errors

**Step 3: Build the library**

Run: `npx vite build`
Expected: Build succeeds with no errors

**Step 4: Commit any remaining fixes**

If any issues were found, fix and commit them.

---

### Task 8: Manual verification in playground

**Step 1: Update playground to test naming**

In `playground/main.ts`, add a test for the rename API after furniture is placed. This is a manual verification step — check that:

1. Double-clicking a selected furniture item in edit mode shows the text input
2. Typing a name and pressing Enter updates the label on canvas
3. Pressing Escape cancels without saving
4. `renameFurniture()` API works programmatically
5. Names are preserved in `toJSON()` / `loadJSON()` roundtrip
6. Undo/redo restores previous names

**Step 2: Final commit**

```bash
git add -A
git commit -m "feat: furniture naming feature complete"
```
