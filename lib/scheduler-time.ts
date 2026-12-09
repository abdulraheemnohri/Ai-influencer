/**
 * Convert a workspace-local datetime-local value to an absolute timestamp.
 *
 * DST policy is deliberate:
 * - nonexistent wall times during a spring-forward gap are rejected (NaN);
 * - repeated wall times during fall-back choose the earlier occurrence.
 * Explicit ISO offsets remain authoritative and bypass workspace timezone rules.
 */
export function scheduledInstant(value: string, timeZone: string): number {
  if (/[zZ]|[+-]\\d{2}:?\\d{2}$/.test(value)) {
    const parsed = Date.parse(value);
    return Number.isFinite(parsed) ? parsed : Number.NaN;
  }

  const match = /^(\\d{4})-(\\d{2})-(\\d{2})T(\\d{2}):(\\d{2})$/.exec(value);
  if (!match) return Number.NaN;

  const [, yearText, monthText, dayText, hourText, minuteText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const hour = Number(hourText);
  const minute = Number(minuteText);

  if (month < 1 || month > 12 || day < 1 || day > 31 || hour > 23 || minute > 59) {
    return Number.NaN;
  }

  // Avoid Date.UTC's special handling of years 0 through 99.
  const wallClock = new Date(0);
  wallClock.setUTCFullYear(year, month - 1, day);
  wallClock.setUTCHours(hour, minute, 0, 0);
  const desired = wallClock.getTime();

  if (
    wallClock.getUTCFullYear() !== year ||
    wallClock.getUTCMonth() !== month - 1 ||
    wallClock.getUTCDate() !== day
  ) return Number.NaN;

  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });

    const readParts = (instant: number) => {
      const parts = formatter.formatToParts(new Date(instant));
      const part = (type: string) => Number(parts.find((item) => item.type === type)?.value || 0);
      return {
        year: part('year'),
        month: part('month'),
        day: part('day'),
        hour: part('hour'),
        minute: part('minute'),
        second: part('second'),
      };
    };

    const offsetAt = (instant: number) => {
      const parts = readParts(instant);
      const represented = Date.UTC(
        parts.year, parts.month - 1, parts.day,
        parts.hour, parts.minute, parts.second
      );
      return represented - instant;
    };

    const matches: number[] = [];
    // Sampling on both sides of the target captures either offset at DST boundaries.
    for (const hours of [-36, -24, -12, 0, 12, 24, 36]) {
      const sample = desired + hours * 60 * 60 * 1000;
      const candidate = desired - offsetAt(sample);
      const parts = readParts(candidate);
      if (
        parts.year === year &&
        parts.month === month &&
        parts.day === day &&
        parts.hour === hour &&
        parts.minute === minute &&
        parts.second === 0
      ) matches.push(candidate);
    }

    const uniqueMatches = [...new Set(matches)].sort((a, b) => a - b);
    // A spring-forward wall time has no matching instant; fall-back can have two.
    return uniqueMatches[0] ?? Number.NaN;
  } catch {
    // Invalid IANA timezone or unsupported Intl configuration.
    return Number.NaN;
  }
}
