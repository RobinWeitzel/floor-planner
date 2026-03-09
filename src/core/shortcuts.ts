// ---------------------------------------------------------------------------
// Keyboard shortcut resolution and matching utilities
// ---------------------------------------------------------------------------

import type { KeyBinding, ShortcutMap } from '../api/types';

// ---- Default shortcut bindings ----------------------------------------------

export const DEFAULT_SHORTCUTS: Required<ShortcutMap> = {
  undo: { key: 'z', ctrlOrCmd: true },
  redo: { key: 'z', ctrlOrCmd: true, shift: true },
  delete: [
    { key: 'Delete' },
    { key: 'Backspace' },
  ],
  flipDirection: { key: 'f' },
  escape: { key: 'Escape' },
};

// ---- Resolved type ----------------------------------------------------------

/** Every action is normalized to an array of bindings, or `false` if disabled. */
export type ResolvedShortcuts = {
  [K in keyof Required<ShortcutMap>]: KeyBinding[] | false;
};

// ---- Resolve user overrides onto defaults -----------------------------------

/** Merge optional user overrides onto defaults, normalizing single bindings to arrays. */
export function resolveShortcuts(
  userShortcuts?: ShortcutMap,
): ResolvedShortcuts {
  const merged: Record<string, KeyBinding | KeyBinding[] | false> = {
    ...DEFAULT_SHORTCUTS,
    ...userShortcuts,
  };

  const result: Record<string, KeyBinding[] | false> = {};

  for (const [action, binding] of Object.entries(merged)) {
    if (binding === false) {
      result[action] = false;
    } else if (Array.isArray(binding)) {
      result[action] = binding;
    } else {
      result[action] = [binding];
    }
  }

  return result as ResolvedShortcuts;
}

// ---- Event matching ---------------------------------------------------------

/** Check if a `KeyboardEvent` matches any of the given bindings. */
export function matchesShortcut(
  event: KeyboardEvent,
  bindings: KeyBinding[] | false,
): boolean {
  if (bindings === false) return false;

  return bindings.some((b) => {
    if (event.key.toLowerCase() !== b.key.toLowerCase()) return false;

    const wantCtrlOrCmd = b.ctrlOrCmd ?? false;
    const hasCtrlOrCmd = !!(event.ctrlKey || event.metaKey);
    if (wantCtrlOrCmd !== hasCtrlOrCmd) return false;

    const wantShift = b.shift ?? false;
    if (wantShift !== !!event.shiftKey) return false;

    return true;
  });
}
