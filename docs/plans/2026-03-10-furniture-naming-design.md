# Furniture Naming Feature Design

## Summary

Allow users to assign custom names to individual furniture items. Names are displayed on the canvas (replacing the type label when set), editable inline via double-click in edit mode, and accessible programmatically via a public API method.

## Data Model

Add an optional `name?: string` field to `FurnitureItemData`:

```typescript
interface FurnitureItemData {
  // ... existing fields ...
  name?: string;  // custom display name, replaces type label when set
}
```

- `FurnitureItem.update(partial)` already handles partial merges — no changes needed.
- Clone, undo/redo, and serialization flow through `toData()`/`fromData()` — no changes needed.
- To clear a name, set `name` to `undefined` or `""` — the renderer falls back to the type label.

## Rendering

In `Renderer.drawFurniture()`, change the label text logic:

```
label = item.name || furnitureType.label
```

If the item has a `name`, display it. Otherwise fall back to the type's `label` (current behavior). No changes to font size, positioning, or style.

## Inline Editing (Double-click in Edit Mode)

1. `SelectTool.onDoubleClick(point)` — if a furniture item is selected and the double-click hits it, emit `rename:start` with item data and screen-space bounding box.
2. `Engine` listens for `rename:start` and creates an HTML `<input>` overlaid on the canvas, positioned to match the furniture item's label area.
3. Input is pre-filled with current name (or empty), auto-focused, styled to blend with canvas (transparent background, white text, centered).
4. On `Enter` or blur: read value, call `plan.updateFurniture(id, { name })`, push history, emit `change`, remove input.
5. On `Escape`: remove input without saving.

The HTML overlay approach provides native text input behavior (selection, clipboard, IME) without building a custom canvas text editor.

## Public API

Add `renameFurniture(id: string, name: string | undefined)` to `FloorPlanner`:

- String value sets the name.
- `undefined` or `""` clears it (falls back to type label).
- Calls `engine.plan.updateFurniture(id, { name })`, pushes history, emits `change`.
- Throws if `id` doesn't match any furniture item.

## Events

No new public events. The existing `change` event covers name changes. The internal `rename:start` event is an implementation detail between `SelectTool` and `Engine`.

## Approach Decision

Chose first-class `name` field over `metadata` bag or separate registry because:
- Natural property of a furniture instance
- Type-safe and discoverable
- Automatically handled by existing serialization/clone/undo-redo
- Minimal data model growth (one optional field)
