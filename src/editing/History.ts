// ---------------------------------------------------------------------------
// History — generic undo/redo stack with configurable depth
// ---------------------------------------------------------------------------

export class History<T> {
  private stack: T[] = [];
  private pointer = -1;
  private readonly maxDepth: number;

  constructor(maxDepth = 50) {
    this.maxDepth = maxDepth;
  }

  // ---- Push ---------------------------------------------------------------

  /**
   * Push a new state snapshot onto the history stack.
   * Deep-clones the state via `structuredClone`.
   * Truncates any future states (redo stack) and trims oldest entries
   * if the stack exceeds `maxDepth`.
   */
  push(state: T): void {
    const cloned = structuredClone(state);

    // Discard any states after the current pointer (clear redo stack)
    this.stack = this.stack.slice(0, this.pointer + 1);

    // Push the new state
    this.stack.push(cloned);
    this.pointer = this.stack.length - 1;

    // Trim oldest entries if over maxDepth
    if (this.stack.length > this.maxDepth) {
      const excess = this.stack.length - this.maxDepth;
      this.stack = this.stack.slice(excess);
      this.pointer -= excess;
    }
  }

  // ---- Undo ---------------------------------------------------------------

  /**
   * Move back one step in history.
   * Returns the previous state (deep-cloned), or `null` if already at the
   * beginning.
   */
  undo(): T | null {
    if (this.pointer <= 0) {
      return null;
    }
    this.pointer--;
    return structuredClone(this.stack[this.pointer]);
  }

  // ---- Redo ---------------------------------------------------------------

  /**
   * Move forward one step in history.
   * Returns the next state (deep-cloned), or `null` if already at the end.
   */
  redo(): T | null {
    if (this.pointer >= this.stack.length - 1) {
      return null;
    }
    this.pointer++;
    return structuredClone(this.stack[this.pointer]);
  }

  // ---- Boolean getters ----------------------------------------------------

  get canUndo(): boolean {
    return this.pointer > 0;
  }

  get canRedo(): boolean {
    return this.pointer < this.stack.length - 1;
  }

  // ---- Clear --------------------------------------------------------------

  /** Reset the history stack and pointer. */
  clear(): void {
    this.stack = [];
    this.pointer = -1;
  }
}
