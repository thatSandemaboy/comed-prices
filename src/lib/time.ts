// ComEd prices follow the clock in northern Illinois. Servers run on UTC and
// visitors can be anywhere, so every hour in the app goes through these helpers.

export const HOUR_MS = 3_600_000;

const partsFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'America/Chicago',
  hourCycle: 'h23',
  year: 'numeric',
  month: 'numeric',
  day: 'numeric',
  hour: 'numeric',
  minute: 'numeric',
});

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface ChicagoTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number; // 0-23
  minute: number;
  weekday: number; // 0 = Sunday
}

export function chicago(ms: number): ChicagoTime {
  const p: Record<string, number> = {};
  for (const { type, value } of partsFormat.formatToParts(ms)) p[type] = Number(value);
  return {
    year: p.year,
    month: p.month,
    day: p.day,
    hour: p.hour,
    minute: p.minute,
    weekday: new Date(Date.UTC(p.year, p.month - 1, p.day)).getUTCDay(),
  };
}

/** The instant at which clocks in Chicago show the given wall time. */
export function fromChicago(year: number, month: number, day: number, hour = 0, minute = 0): number {
  const wall = Date.UTC(year, month - 1, day, hour, minute);
  let guess = wall;
  // Two passes settle the offset, including on the days the clocks change.
  for (let i = 0; i < 2; i++) {
    const c = chicago(guess);
    guess += wall - Date.UTC(c.year, c.month - 1, c.day, c.hour, c.minute);
  }
  return guess;
}

/** Midnight in Chicago, `offset` days from the day that contains `ms`. */
export function chicagoMidnight(ms: number, offset = 0): number {
  const c = chicago(ms);
  return fromChicago(c.year, c.month, c.day + offset);
}

/** The Chicago date as YYYYMMDD. */
export function dayKey(ms: number): string {
  const c = chicago(ms);
  return `${c.year}${String(c.month).padStart(2, '0')}${String(c.day).padStart(2, '0')}`;
}

export function hourLabel(hour: number): string {
  return `${hour % 12 || 12} ${hour < 12 ? 'AM' : 'PM'}`;
}

export function clockLabel(ms: number): string {
  const { hour, minute } = chicago(ms);
  if (minute === 0) return hourLabel(hour);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** "today", "tomorrow" or a weekday name, seen from `now`. */
export function relativeDay(ms: number, now: number): string {
  if (dayKey(ms) === dayKey(now)) return 'today';
  if (dayKey(ms) === dayKey(chicagoMidnight(now, 1))) return 'tomorrow';
  return WEEKDAYS[chicago(ms).weekday];
}

export function longDate(ms: number): string {
  const c = chicago(ms);
  return `${WEEKDAYS[c.weekday]}, ${MONTHS[c.month - 1]} ${c.day}`;
}

export function shortDate(ms: number): string {
  const c = chicago(ms);
  return `${WEEKDAYS[c.weekday].slice(0, 3)} ${MONTHS[c.month - 1]} ${c.day}`;
}
