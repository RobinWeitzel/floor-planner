// ---------------------------------------------------------------------------
// Tests for keyboard shortcut resolution and matching
// ---------------------------------------------------------------------------

import { describe, it, expect } from 'vitest';
import {
  DEFAULT_SHORTCUTS,
  resolveShortcuts,
  matchesShortcut,
} from './shortcuts';
import type { KeyBinding } from '../api/types';

// ---- resolveShortcuts -------------------------------------------------------

describe('resolveShortcuts', () => {
  it('returns defaults when no user overrides are provided', () => {
    const resolved = resolveShortcuts();

    // Undo should be an array with one binding
    expect(resolved.undo).toEqual([{ key: 'z', ctrlOrCmd: true }]);
    // Delete should be an array of two bindings
    expect(resolved.delete).toEqual([
      { key: 'Delete' },
      { key: 'Backspace' },
    ]);
  });

  it('normalizes a single binding to an array', () => {
    const resolved = resolveShortcuts();
    expect(Array.isArray(resolved.flipDirection)).toBe(true);
    expect(resolved.flipDirection).toEqual([{ key: 'f' }]);
  });

  it('disables a shortcut when set to false', () => {
    const resolved = resolveShortcuts({ delete: false });
    expect(resolved.delete).toBe(false);
    // Other shortcuts still use defaults
    expect(resolved.undo).toEqual([{ key: 'z', ctrlOrCmd: true }]);
  });

  it('overrides a shortcut with a custom binding', () => {
    const resolved = resolveShortcuts({
      undo: { key: 'y', ctrlOrCmd: true },
    });
    expect(resolved.undo).toEqual([{ key: 'y', ctrlOrCmd: true }]);
    // Others unchanged
    expect(resolved.delete).toEqual([
      { key: 'Delete' },
      { key: 'Backspace' },
    ]);
  });

  it('preserves array bindings from user overrides', () => {
    const resolved = resolveShortcuts({
      delete: [{ key: 'x' }, { key: 'd', ctrlOrCmd: true }],
    });
    expect(resolved.delete).toEqual([
      { key: 'x' },
      { key: 'd', ctrlOrCmd: true },
    ]);
  });
});

// ---- matchesShortcut --------------------------------------------------------

describe('matchesShortcut', () => {
  function makeEvent(overrides: Partial<KeyboardEvent>): KeyboardEvent {
    return {
      key: '',
      ctrlKey: false,
      metaKey: false,
      shiftKey: false,
      ...overrides,
    } as unknown as KeyboardEvent;
  }

  it('matches a simple key binding', () => {
    const bindings: KeyBinding[] = [{ key: 'f' }];
    expect(matchesShortcut(makeEvent({ key: 'f' }), bindings)).toBe(true);
    expect(matchesShortcut(makeEvent({ key: 'F' }), bindings)).toBe(true);
  });

  it('returns false when key does not match', () => {
    const bindings: KeyBinding[] = [{ key: 'f' }];
    expect(matchesShortcut(makeEvent({ key: 'g' }), bindings)).toBe(false);
  });

  it('matches ctrlOrCmd binding with ctrlKey', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true }];
    expect(matchesShortcut(makeEvent({ key: 'z', ctrlKey: true }), bindings)).toBe(true);
  });

  it('matches ctrlOrCmd binding with metaKey (Mac)', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true }];
    expect(matchesShortcut(makeEvent({ key: 'z', metaKey: true }), bindings)).toBe(true);
  });

  it('rejects when ctrlOrCmd is required but not pressed', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true }];
    expect(matchesShortcut(makeEvent({ key: 'z' }), bindings)).toBe(false);
  });

  it('rejects when ctrl is pressed but not required', () => {
    const bindings: KeyBinding[] = [{ key: 'f' }];
    expect(matchesShortcut(makeEvent({ key: 'f', ctrlKey: true }), bindings)).toBe(false);
  });

  it('matches shift modifier correctly', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true, shift: true }];
    expect(matchesShortcut(makeEvent({ key: 'z', ctrlKey: true, shiftKey: true }), bindings)).toBe(true);
    expect(matchesShortcut(makeEvent({ key: 'Z', ctrlKey: true, shiftKey: true }), bindings)).toBe(true);
  });

  it('rejects when shift is required but not pressed', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true, shift: true }];
    expect(matchesShortcut(makeEvent({ key: 'z', ctrlKey: true }), bindings)).toBe(false);
  });

  it('rejects when shift is pressed but not required', () => {
    const bindings: KeyBinding[] = [{ key: 'z', ctrlOrCmd: true }];
    expect(matchesShortcut(makeEvent({ key: 'z', ctrlKey: true, shiftKey: true }), bindings)).toBe(false);
  });

  it('matches any of multiple bindings', () => {
    const bindings: KeyBinding[] = [{ key: 'Delete' }, { key: 'Backspace' }];
    expect(matchesShortcut(makeEvent({ key: 'Delete' }), bindings)).toBe(true);
    expect(matchesShortcut(makeEvent({ key: 'Backspace' }), bindings)).toBe(true);
  });

  it('returns false when bindings is false (disabled)', () => {
    expect(matchesShortcut(makeEvent({ key: 'f' }), false)).toBe(false);
  });
});
