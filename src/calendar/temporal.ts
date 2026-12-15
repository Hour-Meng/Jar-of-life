import { Temporal as PolyfillTemporal } from 'temporal-polyfill';
import type { ClockState, YearEndPhase } from '../types/jar';

/**
 * Ensure `globalThis.Temporal` is available safely across all browsers (including Safari)
 * without requiring an external CDN request, following Modern Web Guidance.
 */
export function ensureTemporal(): typeof PolyfillTemporal {
  const g = globalThis as typeof globalThis & { Temporal?: typeof PolyfillTemporal };
  if (typeof g.Temporal === 'undefined') {
    g.Temporal = PolyfillTemporal;
  }
  return g.Temporal;
}

export function getTemporal(): typeof PolyfillTemporal {
  return ensureTemporal();
}

export function getLocalTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/**
 * Parse a location-agnostic plain calendar date string (`YYYY-MM-DD`) via `Temporal.PlainDate`.
 */
export function parsePlainDate(dateStr: string) {
  const T = getTemporal();
  return T.PlainDate.from(dateStr);
}

/**
 * Returns the active ZonedDateTime — either real wall clock in the user's local IANA timezone
 * or a simulated local PlainDateTime projected into the user's timezone for seasonal/countdown previews.
 */
export function resolveActiveZonedDateTime(
  simulatedDateTime: string | null,
  timeZone: string = getLocalTimeZone(),
) {
  const T = getTemporal();
  if (simulatedDateTime) {
    try {
      const pdt = T.PlainDateTime.from(simulatedDateTime);
      return pdt.toZonedDateTime(timeZone);
    } catch {
      // Fall back to real clock if user entered an invalid custom simulation timestamp
    }
  }
  return T.Now.zonedDateTimeISO(timeZone);
}

/**
 * Compute full Temporal-accurate clock state, including the exact 10-minute New Year's Eve
 * lockdown window (Dec 31 23:50:00 through 23:59:59) and midnight explosion trigger.
 *
 * Also handles inspecting a past year (always `exploded` / sealed for recap) vs active year.
 */
export function computeClockState(
  simulatedDateTime: string | null,
  viewingYear?: number,
  explodedYears: number[] = [],
  timeZone: string = getLocalTimeZone(),
): ClockState {
  const T = getTemporal();
  const zdt = resolveActiveZonedDateTime(simulatedDateTime, timeZone);
  const plainDateObj = zdt.toPlainDate();
  const activeYear = viewingYear ?? plainDateObj.year;

  // Next year's midnight boundary in the user's IANA time zone
  const nextYearStart = T.PlainDate.from({ year: activeYear + 1, month: 1, day: 1 })
    .toPlainDateTime(T.PlainTime.from('00:00:00'))
    .toZonedDateTime(timeZone);

  const lockStart = nextYearStart.subtract({ minutes: 10 });

  let phase: YearEndPhase = 'active';
  let secondsUntilNewYear = 0;

  if (explodedYears.includes(activeYear)) {
    phase = 'exploded';
    secondsUntilNewYear = 0;
  } else if (T.ZonedDateTime.compare(zdt, nextYearStart) >= 0) {
    phase = 'exploded';
    secondsUntilNewYear = 0;
  } else if (T.ZonedDateTime.compare(zdt, lockStart) >= 0) {
    phase = 'countdown-lock';
    const diff = zdt.until(nextYearStart, { largestUnit: 'second', smallestUnit: 'second' });
    secondsUntilNewYear = Math.max(0, Math.min(600, Math.ceil(diff.seconds)));
  } else {
    phase = 'active';
    const diff = zdt.until(nextYearStart, { largestUnit: 'second', smallestUnit: 'second' });
    secondsUntilNewYear = Math.max(0, diff.seconds);
  }

  const mm = String(Math.floor(secondsUntilNewYear / 60)).padStart(2, '0');
  const ss = String(secondsUntilNewYear % 60).padStart(2, '0');

  return {
    plainDate: plainDateObj.toString(),
    year: plainDateObj.year,
    month: plainDateObj.month,
    day: plainDateObj.day,
    hour: zdt.hour,
    minute: zdt.minute,
    second: zdt.second,
    dayOfYear: plainDateObj.dayOfYear,
    daysInYear: plainDateObj.daysInYear,
    isLeapYear: plainDateObj.inLeapYear,
    isSimulated: Boolean(simulatedDateTime),
    timeZone,
    phase,
    secondsUntilNewYear,
    countdownText: `${mm}:${ss}`,
  };
}

export function formatReadableDate(dateStr: string, locale?: string): string {
  const pd = parsePlainDate(dateStr);
  return pd.toLocaleString(locale, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

export function formatShortDate(dateStr: string, locale?: string): string {
  const pd = parsePlainDate(dateStr);
  return pd.toLocaleString(locale, {
    month: 'short',
    day: 'numeric',
  });
}

export function getMonthName(month: number, locale?: string): string {
  const T = getTemporal();
  const pd = T.PlainDate.from({ year: 2026, month, day: 1 });
  return pd.toLocaleString(locale, { month: 'long' });
}

export function getShortMonthName(month: number, locale?: string): string {
  const T = getTemporal();
  const pd = T.PlainDate.from({ year: 2026, month, day: 1 });
  return pd.toLocaleString(locale, { month: 'short' });
}
