// ---------------------------------------------------------------------------
// Tests for ToolManager — tool registration, activation, event delegation
// ---------------------------------------------------------------------------

import { describe, it, expect, vi, beforeEach } from 'vitest';
import { ToolManager } from './ToolManager';
import type { Tool } from './Tool';

/** Create a mock Tool with vi.fn() for all methods. */
function createMockTool(name: string): Tool {
  return {
    name,
    onMouseDown: vi.fn(),
    onMouseMove: vi.fn(),
    onMouseUp: vi.fn(),
    onKeyDown: vi.fn(),
    getPreview: vi.fn(() => null),
    activate: vi.fn(),
    deactivate: vi.fn(),
  };
}

describe('ToolManager', () => {
  let manager: ToolManager;
  let selectTool: Tool;
  let wallTool: Tool;

  beforeEach(() => {
    manager = new ToolManager();
    selectTool = createMockTool('select');
    wallTool = createMockTool('wall');
  });

  // ---- Registration -------------------------------------------------------

  describe('register', () => {
    it('adds a tool that can later be activated', () => {
      manager.register(selectTool);
      manager.setTool('select');
      expect(manager.getActiveTool()).toBe(selectTool);
    });

    it('supports registering multiple tools', () => {
      manager.register(selectTool);
      manager.register(wallTool);
      manager.setTool('wall');
      expect(manager.getActiveTool()).toBe(wallTool);
    });
  });

  // ---- setTool ------------------------------------------------------------

  describe('setTool', () => {
    it('activates the named tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      expect(selectTool.activate).toHaveBeenCalledTimes(1);
    });

    it('passes options to activate', () => {
      manager.register(wallTool);
      const opts = { thickness: 10 };
      manager.setTool('wall', opts);

      expect(wallTool.activate).toHaveBeenCalledWith(opts);
    });

    it('calls deactivate on previous tool and activate on new tool', () => {
      manager.register(selectTool);
      manager.register(wallTool);

      manager.setTool('select');
      manager.setTool('wall');

      expect(selectTool.deactivate).toHaveBeenCalledTimes(1);
      expect(wallTool.activate).toHaveBeenCalledTimes(1);
    });

    it('throws when setting an unknown tool', () => {
      expect(() => manager.setTool('nonexistent')).toThrow();
    });

    it('works with select as default tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      expect(manager.getActiveTool()).toBe(selectTool);
      expect(selectTool.activate).toHaveBeenCalled();
    });
  });

  // ---- getActiveTool ------------------------------------------------------

  describe('getActiveTool', () => {
    it('returns null when no tool is active', () => {
      expect(manager.getActiveTool()).toBeNull();
    });

    it('returns current active tool', () => {
      manager.register(selectTool);
      manager.setTool('select');
      expect(manager.getActiveTool()).toBe(selectTool);
    });
  });

  // ---- Event delegation ---------------------------------------------------

  describe('event delegation', () => {
    const worldPoint = { x: 100, y: 200 };
    const mouseEvent = {} as MouseEvent;
    const keyEvent = {} as KeyboardEvent;

    it('delegates onMouseDown to active tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      manager.onMouseDown(worldPoint, mouseEvent);
      expect(selectTool.onMouseDown).toHaveBeenCalledWith(
        worldPoint,
        mouseEvent,
      );
    });

    it('delegates onMouseMove to active tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      manager.onMouseMove(worldPoint, mouseEvent);
      expect(selectTool.onMouseMove).toHaveBeenCalledWith(
        worldPoint,
        mouseEvent,
      );
    });

    it('delegates onMouseUp to active tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      manager.onMouseUp(worldPoint, mouseEvent);
      expect(selectTool.onMouseUp).toHaveBeenCalledWith(
        worldPoint,
        mouseEvent,
      );
    });

    it('delegates onKeyDown to active tool', () => {
      manager.register(selectTool);
      manager.setTool('select');

      manager.onKeyDown(keyEvent);
      expect(selectTool.onKeyDown).toHaveBeenCalledWith(keyEvent);
    });

    it('does not throw when no active tool and events are fired', () => {
      expect(() => manager.onMouseDown(worldPoint, mouseEvent)).not.toThrow();
      expect(() => manager.onMouseMove(worldPoint, mouseEvent)).not.toThrow();
      expect(() => manager.onMouseUp(worldPoint, mouseEvent)).not.toThrow();
      expect(() => manager.onKeyDown(keyEvent)).not.toThrow();
    });
  });
});
