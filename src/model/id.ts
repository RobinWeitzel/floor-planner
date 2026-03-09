// ---------------------------------------------------------------------------
// Simple ID generator for floor-plan entities
// ---------------------------------------------------------------------------

let counter = 0;

/** Generate a unique ID prefixed with `fp_`. */
export const generateId = (): string => 'fp_' + (++counter);

/** Reset the counter to 0 — useful in tests to get deterministic IDs. */
export const resetIdCounter = (): void => {
  counter = 0;
};
