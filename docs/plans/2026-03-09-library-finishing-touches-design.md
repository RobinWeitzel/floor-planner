# Library Finishing Touches — Design

## Goal

Prepare `floor-planner` for npm publication with a minimal, self-documenting API that an AI agent can integrate correctly from types and a short README alone.

## Scope

### 1. README.md
- Install instructions
- Quick-start (~10 lines showing full lifecycle: create, configure, listen, serialize)
- API reference table (every public method, one-line description)
- Events table
- Keyboard shortcuts (F to flip door, Delete to remove)
- TypeScript types note

### 2. JSDoc on FloorPlanner facade
- Every method gets a one-liner JSDoc
- Parameters documented where not self-evident (e.g. `setTool` options)

### 3. package.json polish
- Add `description`, `keywords`, `sideEffects: false`
- Verify `exports` map is correct for modern bundlers

### 4. Remove dead public exports
- Remove `serialize`/`deserialize` from barrel — they operate on internal `FloorPlan` model, not useful to consumers
- `toJSON()`/`loadJSON()` on the facade is the public serialization API

### 5. Commit all changes
- Commit bug fixes + enhancements from this session
- Commit the finishing touches as a separate commit

## Out of scope
- CHANGELOG, contributing guide, LLMS.txt
- CSS/theming customization API
- Default export (named only)
