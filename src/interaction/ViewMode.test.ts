// ---------------------------------------------------------------------------
// ViewMode — unit tests
// ---------------------------------------------------------------------------

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ViewMode } from './ViewMode';
import { FloorPlan } from '../model/FloorPlan';
import { HitTester } from '../core/HitTester';
import { EventBus } from './EventBus';
import { FurnitureType } from '../model/FurnitureType';
import type { FloorPlannerEventMap, FurnitureItemData } from '../api/types';

// ---- helpers ---------------------------------------------------------------

function createRegistry(): Map<string, FurnitureType> {
  const reg = new Map<string, FurnitureType>();
  reg.set(
    'table',
    new FurnitureType({
      id: 'table',
      label: 'Table',
      shape: 'rectangle',
      defaultWidth: 60,
      defaultHeight: 40,
    }),
  );
  reg.set(
    'chair',
    new FurnitureType({
      id: 'chair',
      label: 'Chair',
      shape: 'rectangle',
      defaultWidth: 20,
      defaultHeight: 20,
    }),
  );
  return reg;
}

function setup(options?: {
  selectableTypes?: string[];
  items?: Array<Omit<FurnitureItemData, 'id'> & { id?: string }>;
}) {
  const plan = FloorPlan.create();
  const registry = createRegistry();
  const eventBus = new EventBus<FloorPlannerEventMap>();
  const selectableTypes = options?.selectableTypes ?? ['table'];

  // Add furniture items
  const items = options?.items ?? [];
  const addedItems: FurnitureItemData[] = [];
  for (const item of items) {
    const added = plan.addFurniture({
      typeId: item.typeId,
      x: item.x,
      y: item.y,
      rotation: item.rotation,
      width: item.width,
      height: item.height,
      selectable: item.selectable,
    });
    addedItems.push(added.toData());
  }

  const hitTester = new HitTester(plan, registry);
  const mode = new ViewMode(plan, hitTester, eventBus, selectableTypes);

  return { plan, hitTester, eventBus, mode, addedItems };
}

// ---- tests -----------------------------------------------------------------

describe('ViewMode', () => {
  describe('click on selectable furniture', () => {
    it('emits select event with item data when clicking selectable furniture', () => {
      const { mode, eventBus, addedItems } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      // Click on the table (inside its bounds)
      mode.onMouseDown({ x: 100, y: 100 });

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({
        item: expect.objectContaining({
          typeId: 'table',
          x: 100,
          y: 100,
        }),
      });
    });
  });

  describe('click on non-selectable furniture', () => {
    it('does not emit select event with item data', () => {
      const { mode, eventBus } = setup({
        selectableTypes: ['table'], // chair is not selectable
        items: [
          { typeId: 'chair', x: 100, y: 100, rotation: 0, width: 20, height: 20 },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      // Click on the chair (inside its bounds)
      mode.onMouseDown({ x: 100, y: 100 });

      // Should deselect (emit null), not emit the item
      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({ item: null });
    });
  });

  describe('per-item selectable override', () => {
    it('item with selectable: true is selectable even if typeId not in list', () => {
      const { mode, eventBus } = setup({
        selectableTypes: [], // nothing is selectable by type
        items: [
          {
            typeId: 'chair',
            x: 100,
            y: 100,
            rotation: 0,
            width: 20,
            height: 20,
            selectable: true,
          },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      mode.onMouseDown({ x: 100, y: 100 });

      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({
        item: expect.objectContaining({
          typeId: 'chair',
          selectable: true,
        }),
      });
    });

    it('item with selectable: false is NOT selectable even if typeId IS in list', () => {
      const { mode, eventBus } = setup({
        selectableTypes: ['table'],
        items: [
          {
            typeId: 'table',
            x: 100,
            y: 100,
            rotation: 0,
            width: 60,
            height: 40,
            selectable: false,
          },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      mode.onMouseDown({ x: 100, y: 100 });

      // Should deselect (emit null)
      expect(handler).toHaveBeenCalledTimes(1);
      expect(handler).toHaveBeenCalledWith({ item: null });
    });
  });

  describe('click empty space', () => {
    it('emits select with { item: null } (deselect)', () => {
      const { mode, eventBus } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      // First select the table
      mode.onMouseDown({ x: 100, y: 100 });
      expect(handler).toHaveBeenCalledTimes(1);

      // Then click on empty space
      mode.onMouseDown({ x: 500, y: 500 });
      expect(handler).toHaveBeenCalledTimes(2);
      expect(handler).toHaveBeenLastCalledWith({ item: null });
    });
  });

  describe('hover on selectable item', () => {
    it('sets hoveredId', () => {
      const { mode, addedItems } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      expect(mode.getHoveredId()).toBeNull();

      // Hover over the table
      mode.onMouseMove({ x: 100, y: 100 });

      expect(mode.getHoveredId()).not.toBeNull();
    });
  });

  describe('hover on non-selectable item', () => {
    it('hoveredId stays null', () => {
      const { mode } = setup({
        selectableTypes: ['table'], // chair is not selectable
        items: [
          { typeId: 'chair', x: 100, y: 100, rotation: 0, width: 20, height: 20 },
        ],
      });

      mode.onMouseMove({ x: 100, y: 100 });

      expect(mode.getHoveredId()).toBeNull();
    });
  });

  describe('accessors', () => {
    it('getSelectedId() returns null initially', () => {
      const { mode } = setup();
      expect(mode.getSelectedId()).toBeNull();
    });

    it('getHoveredId() returns null initially', () => {
      const { mode } = setup();
      expect(mode.getHoveredId()).toBeNull();
    });

    it('getSelectedId() returns the selected item id after selection', () => {
      const { mode } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      mode.onMouseDown({ x: 100, y: 100 });

      expect(mode.getSelectedId()).not.toBeNull();
    });

    it('getSelectedId() returns null after deselection', () => {
      const { mode } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      mode.onMouseDown({ x: 100, y: 100 });
      expect(mode.getSelectedId()).not.toBeNull();

      mode.onMouseDown({ x: 500, y: 500 });
      expect(mode.getSelectedId()).toBeNull();
    });

    it('clearSelection() clears selected and hovered ids', () => {
      const { mode } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      mode.onMouseDown({ x: 100, y: 100 });
      mode.onMouseMove({ x: 100, y: 100 });
      expect(mode.getSelectedId()).not.toBeNull();
      expect(mode.getHoveredId()).not.toBeNull();

      mode.clearSelection();
      expect(mode.getSelectedId()).toBeNull();
      expect(mode.getHoveredId()).toBeNull();
    });
  });

  describe('getCursor()', () => {
    it('returns "pointer" when hovering over a selectable item', () => {
      const { mode } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      mode.onMouseMove({ x: 100, y: 100 });
      expect(mode.getCursor()).toBe('pointer');
    });

    it('returns "default" when not hovering', () => {
      const { mode } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'table', x: 100, y: 100, rotation: 0, width: 60, height: 40 },
        ],
      });

      expect(mode.getCursor()).toBe('default');
    });
  });

  describe('setSelectableTypes()', () => {
    it('updates selectability dynamically', () => {
      const { mode, eventBus } = setup({
        selectableTypes: ['table'],
        items: [
          { typeId: 'chair', x: 100, y: 100, rotation: 0, width: 20, height: 20 },
        ],
      });

      const handler = vi.fn();
      eventBus.on('select', handler);

      // Chair is not selectable yet
      mode.onMouseDown({ x: 100, y: 100 });
      expect(handler).toHaveBeenLastCalledWith({ item: null });

      // Make chair selectable
      mode.setSelectableTypes(['chair']);
      mode.onMouseDown({ x: 100, y: 100 });
      expect(handler).toHaveBeenLastCalledWith({
        item: expect.objectContaining({ typeId: 'chair' }),
      });
    });
  });
});
