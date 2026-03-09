// ---------------------------------------------------------------------------
// ToolManager — registers tools and delegates input events to the active tool
// ---------------------------------------------------------------------------

import type { Point } from '../api/types';
import type { Tool } from './Tool';

export class ToolManager {
  private readonly tools = new Map<string, Tool>();
  private activeTool: Tool | null = null;

  // ---- Registration -------------------------------------------------------

  /** Register a tool by its name. */
  register(tool: Tool): void {
    this.tools.set(tool.name, tool);
  }

  // ---- Activation ---------------------------------------------------------

  /**
   * Switch to the tool with the given name.
   * Deactivates the current tool and activates the new one.
   * Throws if the name is not registered.
   */
  setTool(name: string, options?: Record<string, unknown>): void {
    const tool = this.tools.get(name);
    if (!tool) {
      throw new Error(`Unknown tool: "${name}"`);
    }

    if (this.activeTool) {
      this.activeTool.deactivate();
    }

    this.activeTool = tool;
    tool.activate(options);
  }

  /** Return the currently active tool, or null if none is active. */
  getActiveTool(): Tool | null {
    return this.activeTool;
  }

  // ---- Event delegation ---------------------------------------------------

  onMouseDown(worldPoint: Point, event: MouseEvent): void {
    this.activeTool?.onMouseDown(worldPoint, event);
  }

  onMouseMove(worldPoint: Point, event: MouseEvent): void {
    this.activeTool?.onMouseMove(worldPoint, event);
  }

  onMouseUp(worldPoint: Point, event: MouseEvent): void {
    this.activeTool?.onMouseUp(worldPoint, event);
  }

  onKeyDown(event: KeyboardEvent): void {
    this.activeTool?.onKeyDown(event);
  }
}
