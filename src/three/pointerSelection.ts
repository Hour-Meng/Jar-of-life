export interface PointerPoint {
  x: number;
  y: number;
}

export const ORBIT_DRAG_THRESHOLD_PX = 14;

/**
 * Returns true when pointer travel exceeds the tap/click slop threshold (indicating an orbit drag).
 */
export function isOrbitDrag(down: PointerPoint, up: PointerPoint): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) > ORBIT_DRAG_THRESHOLD_PX;
}

/**
 * Resolves the clicked token entry ID, falling back to pointerdown or hover picks for moving slips.
 */
export function resolveClickedToken(
  upEntryId: string | null,
  downEntryId: string | null,
  hoveredEntryId: string | null,
): string | null {
  return upEntryId ?? downEntryId ?? hoveredEntryId;
}

/**
 * Defers selection until after the current pointerup -> click turn finishes so modal dialogs
 * opened for off-center floating slips are not light-dismissed by the trailing click event.
 */
export function scheduleSelectionAfterClick(
  schedule: (cb: () => void, ms: number) => number,
  cancel: (id: number) => void,
  previousTimerId: number | null,
  onSelect: () => void,
): number {
  if (previousTimerId !== null) {
    cancel(previousTimerId);
  }
  return schedule(onSelect, 0);
}
