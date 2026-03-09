// ---------------------------------------------------------------------------
// Tests for History — undo/redo with configurable depth
// ---------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import { History } from './History';

describe('History', () => {
  // ---- push / undo --------------------------------------------------------

  describe('push and undo', () => {
    it('push adds snapshot, undo returns previous state', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });

      const result = history.undo();
      expect(result).toEqual({ value: 2 });
    });

    it('undo returns null when at the beginning', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });

      const result = history.undo();
      expect(result).toBeNull();
    });

    it('multiple undos walk back through history', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });

      expect(history.undo()).toEqual({ value: 2 });
      expect(history.undo()).toEqual({ value: 1 });
      expect(history.undo()).toBeNull();
    });
  });

  // ---- redo ---------------------------------------------------------------

  describe('redo', () => {
    it('redo after undo returns forward state', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });

      history.undo(); // back to 2
      const result = history.redo();
      expect(result).toEqual({ value: 3 });
    });

    it('redo returns null when at the end', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });

      const result = history.redo();
      expect(result).toBeNull();
    });
  });

  // ---- Push after undo clears redo stack ----------------------------------

  describe('push after undo', () => {
    it('clears redo stack (future states discarded)', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });

      history.undo(); // back to 2
      history.push({ value: 4 }); // should discard state 3

      expect(history.canRedo).toBe(false);
      expect(history.redo()).toBeNull();
      expect(history.undo()).toEqual({ value: 2 });
    });
  });

  // ---- maxDepth -----------------------------------------------------------

  describe('maxDepth', () => {
    it('oldest states are discarded when limit is reached', () => {
      const history = new History<{ value: number }>(3);
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });
      history.push({ value: 4 }); // should discard value: 1

      // Can only undo twice (to value 3, then value 2)
      expect(history.undo()).toEqual({ value: 3 });
      expect(history.undo()).toEqual({ value: 2 });
      expect(history.undo()).toBeNull(); // value 1 has been discarded
    });
  });

  // ---- canUndo / canRedo --------------------------------------------------

  describe('canUndo / canRedo', () => {
    it('canUndo is false when at the beginning', () => {
      const history = new History<{ value: number }>();
      expect(history.canUndo).toBe(false);

      history.push({ value: 1 });
      expect(history.canUndo).toBe(false); // only one state
    });

    it('canUndo is true when there are previous states', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      expect(history.canUndo).toBe(true);
    });

    it('canRedo is false when at the end', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      expect(history.canRedo).toBe(false);
    });

    it('canRedo is true after undo', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.undo();
      expect(history.canRedo).toBe(true);
    });
  });

  // ---- Deep cloning -------------------------------------------------------

  describe('deep cloning', () => {
    it('mutation after push does not affect stored history', () => {
      const history = new History<{ value: number; nested: { a: number } }>();
      const obj = { value: 1, nested: { a: 10 } };
      history.push(obj);

      // Mutate the original object
      obj.value = 999;
      obj.nested.a = 999;

      history.push({ value: 2, nested: { a: 20 } });

      // Undo should return the original unmodified state
      const result = history.undo();
      expect(result).toEqual({ value: 1, nested: { a: 10 } });
    });

    it('mutation of returned undo state does not affect history', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });

      const undone = history.undo()!;
      undone.value = 999;

      // Redo and then undo again should still return original
      history.redo();
      const undoneAgain = history.undo()!;
      expect(undoneAgain.value).toBe(1);
    });
  });

  // ---- clear --------------------------------------------------------------

  describe('clear', () => {
    it('resets stack and pointer', () => {
      const history = new History<{ value: number }>();
      history.push({ value: 1 });
      history.push({ value: 2 });
      history.push({ value: 3 });

      history.clear();

      expect(history.canUndo).toBe(false);
      expect(history.canRedo).toBe(false);
      expect(history.undo()).toBeNull();
      expect(history.redo()).toBeNull();
    });
  });
});
