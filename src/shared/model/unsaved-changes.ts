function areSerializedValuesEqual(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (a === undefined && b === '') return true;
  if (b === undefined && a === '') return true;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
    return false;
  }
  return JSON.stringify(a) === JSON.stringify(b);
}

/**
 * Counts how many top-level fields in `current` differ from `baseline`.
 */
export function countRecordFieldChanges<T extends Record<string, unknown>>(
  baseline: T,
  current: T,
  keys?: readonly (keyof T)[],
): number {
  const targetKeys =
    keys ??
    (Array.from(new Set([...Object.keys(baseline), ...Object.keys(current)])) as Array<keyof T>);
  let changed = 0;
  for (const key of targetKeys) {
    if (!areSerializedValuesEqual(baseline[key], current[key])) {
      changed += 1;
    }
  }
  return changed;
}
