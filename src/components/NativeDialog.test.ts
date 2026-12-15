import { describe, expect, it } from 'vitest';
import { isWithinLightDismissGuard } from './NativeDialog';

describe('NativeDialog light-dismiss guard', () => {
  it('guards against same-gesture dismissal right after showModal()', () => {
    const openedAt = 1000;
    expect(isWithinLightDismissGuard(openedAt, 1000)).toBe(true);
    expect(isWithinLightDismissGuard(openedAt, 1015)).toBe(true);
    expect(isWithinLightDismissGuard(openedAt, 1079)).toBe(true);
  });

  it('allows intentional backdrop/Esc dismissal after the opening gesture window', () => {
    const openedAt = 1000;
    expect(isWithinLightDismissGuard(openedAt, 1080)).toBe(false);
    expect(isWithinLightDismissGuard(openedAt, 1250)).toBe(false);
    expect(isWithinLightDismissGuard(null, 1010)).toBe(false);
  });
});
