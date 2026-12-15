import { describe, expect, it } from 'vitest';
import { computeClockState } from './temporal';
import { resolveAtmosphereForDate } from './worldEvents';

describe('worldEvents seasonal and worldwide calendar resolver', () => {
  it('activates Halloween atmosphere in late October', () => {
    const oct29 = resolveAtmosphereForDate('2026-10-29');
    const oct31 = resolveAtmosphereForDate('2026-10-31');
    expect(oct29.id).toBe('event-halloween');
    expect(oct31.id).toBe('event-halloween');
    expect(oct31.preferredSurface).toBe('dark');
  });

  it('uses October monthly baseline earlier in October', () => {
    const oct10 = resolveAtmosphereForDate('2026-10-10');
    expect(oct10.id).toBe('month-10');
  });

  it('resolves worldwide cultural and astronomical events accurately', () => {
    expect(resolveAtmosphereForDate('2026-01-01').id).toBe('event-new-year-day');
    expect(resolveAtmosphereForDate('2026-02-17').id).toBe('event-lunar-new-year');
    expect(resolveAtmosphereForDate('2026-03-04').id).toBe('event-holi');
    expect(resolveAtmosphereForDate('2026-04-02').id).toBe('event-hanami');
    expect(resolveAtmosphereForDate('2026-06-21').id).toBe('event-solstice-summer');
    expect(resolveAtmosphereForDate('2026-07-07').id).toBe('event-tanabata');
    expect(resolveAtmosphereForDate('2026-11-01').id).toBe('event-dia-muertos');
    expect(resolveAtmosphereForDate('2026-11-08').id).toBe('event-diwali');
    expect(resolveAtmosphereForDate('2026-12-25').id).toBe('event-christmas');
    expect(resolveAtmosphereForDate('2026-12-31').id).toBe('event-nye');
  });

  it('allows manual preview override of any atmosphere', () => {
    const forced = resolveAtmosphereForDate('2026-05-12', 'event-halloween');
    expect(forced.id).toBe('event-halloween');
  });
});

describe('computeClockState 10-minute New Year lock and explosion', () => {
  const tz = 'UTC';

  it('keeps jar active right up to 23:49:59 on Dec 31', () => {
    const state = computeClockState('2026-12-31T23:49:59', 2026, [], tz);
    expect(state.phase).toBe('active');
    expect(state.secondsUntilNewYear).toBe(601);
  });

  it('locks editing and begins 10-minute countdown at 23:50:00 on Dec 31', () => {
    const startLock = computeClockState('2026-12-31T23:50:00', 2026, [], tz);
    expect(startLock.phase).toBe('countdown-lock');
    expect(startLock.secondsUntilNewYear).toBe(600);
    expect(startLock.countdownText).toBe('10:00');

    const finalSecond = computeClockState('2026-12-31T23:59:59', 2026, [], tz);
    expect(finalSecond.phase).toBe('countdown-lock');
    expect(finalSecond.secondsUntilNewYear).toBe(1);
    expect(finalSecond.countdownText).toBe('00:01');
  });

  it('transitions to exploded phase at midnight of the next year', () => {
    const midnight = computeClockState('2027-01-01T00:00:00', 2026, [], tz);
    expect(midnight.phase).toBe('exploded');
    expect(midnight.secondsUntilNewYear).toBe(0);
  });

  it('respects previously exploded years', () => {
    const midYear = computeClockState('2026-06-15T12:00:00', 2026, [2026], tz);
    expect(midYear.phase).toBe('exploded');
  });
});
