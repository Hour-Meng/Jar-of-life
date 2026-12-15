import { describe, expect, it, vi } from 'vitest';
import {
  isOrbitDrag,
  ORBIT_DRAG_THRESHOLD_PX,
  resolveClickedToken,
  scheduleSelectionAfterClick,
} from './pointerSelection';

describe('pointerSelection for floating jar slips', () => {
  it('treats small pointer jitter as a click and larger travel as an orbit drag', () => {
    expect(isOrbitDrag({ x: 100, y: 100 }, { x: 106, y: 108 })).toBe(false);
    expect(isOrbitDrag({ x: 100, y: 100 }, { x: 100 + ORBIT_DRAG_THRESHOLD_PX, y: 100 })).toBe(
      false,
    );
    expect(isOrbitDrag({ x: 100, y: 100 }, { x: 120, y: 112 })).toBe(true);
  });

  it('resolves floating slips via up hit, pointerdown hit, or active hover fallback', () => {
    expect(resolveClickedToken('entry-up', 'entry-down', 'entry-hover')).toBe('entry-up');
    expect(resolveClickedToken(null, 'entry-down', 'entry-hover')).toBe('entry-down');
    expect(resolveClickedToken(null, null, 'entry-hover')).toBe('entry-hover');
    expect(resolveClickedToken(null, null, null)).toBeNull();
  });

  it('defers selection past the pointerup -> click turn and cancels superseded timers', () => {
    const callbacks: Array<() => void> = [];
    const schedule = vi.fn((cb: () => void) => {
      callbacks.push(cb);
      return callbacks.length;
    });
    const cancel = vi.fn();
    const onSelectFirst = vi.fn();
    const onSelectSecond = vi.fn();

    const firstId = scheduleSelectionAfterClick(schedule, cancel, null, onSelectFirst);
    expect(firstId).toBe(1);
    expect(onSelectFirst).not.toHaveBeenCalled();
    expect(schedule).toHaveBeenCalledWith(expect.any(Function), 0);

    const secondId = scheduleSelectionAfterClick(schedule, cancel, firstId, onSelectSecond);
    expect(secondId).toBe(2);
    expect(cancel).toHaveBeenCalledWith(firstId);
    expect(onSelectSecond).not.toHaveBeenCalled();

    callbacks[1]();
    expect(onSelectSecond).toHaveBeenCalledTimes(1);
  });
});
