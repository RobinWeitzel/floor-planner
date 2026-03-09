// ---------------------------------------------------------------------------
// Serialization / Deserialization helpers
// ---------------------------------------------------------------------------

import { FloorPlan } from '../model/FloorPlan';
import type { FloorPlanData } from './types';

const CURRENT_VERSION = 1;

/**
 * Serialize a FloorPlan model instance to a plain JSON-compatible data object.
 */
export function serialize(plan: FloorPlan): FloorPlanData {
  return plan.toData();
}

/**
 * Reconstruct a FloorPlan model instance from a plain data object.
 *
 * Validates that the data contains a supported version number before
 * attempting reconstruction.
 *
 * @throws {Error} If the version field is missing, not a number, or
 *   refers to an unsupported version.
 */
export function deserialize(data: FloorPlanData): FloorPlan {
  if (data == null || typeof data.version !== 'number') {
    throw new Error(
      'Invalid floor plan data: missing or non-numeric "version" field.',
    );
  }

  if (data.version < 1 || data.version > CURRENT_VERSION) {
    throw new Error(
      `Unsupported floor plan version ${data.version}. ` +
        `Expected version 1..${CURRENT_VERSION}.`,
    );
  }

  return FloorPlan.fromData(data);
}
