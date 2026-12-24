// Builds everything the dashboard shows from ComEd's feeds. Server only.

import { get5MinutePrices, getCurrentHourAverage, getDayAheadPrices, type PricePoint } from './comed-api';
import { median, type Board, type HourPrice } from './planner';
import { HOUR_MS, chicago, chicagoMidnight } from './time';

const PAST_HOURS = 4;
const FUTURE_HOURS = 36; // a start within 24 hours, plus room for a long run
const MONTH_DAYS = 30;

const floorHour = (ms: number) => Math.floor(ms / HOUR_MS) * HOUR_MS;

/** Averages 5-minute prices into clock hours, keyed by the start of the hour. */
export function toHourly(points: PricePoint[]): Map<number, number> {
  const groups = new Map<number, number[]>();
  for (const { millisUTC, price } of points) {
    const t = floorHour(millisUTC);
    const group = groups.get(t);
    if (group) group.push(price);
    else groups.set(t, [price]);
  }
  return new Map(
    Array.from(groups, ([t, prices]) => [t, prices.reduce((a, b) => a + b, 0) / prices.length])
  );
}

const isWeekend = (weekday: number) => weekday === 0 || weekday === 6;

/** The median price for the same hour on the same kind of day, weekday or weekend. */
export function typicalPrice(month: Map<number, number>, t: number): number | null {
  const target = chicago(t);
  const sameHour: number[] = [];
  const sameKind: number[] = [];
  for (const [at, price] of month) {
    const c = chicago(at);
    if (c.hour !== target.hour) continue;
    sameHour.push(price);
    if (isWeekend(c.weekday) === isWeekend(target.weekday)) sameKind.push(price);
  }
  const sample = sameKind.length >= 4 ? sameKind : sameHour;
  return sample.length ? median(sample) : null;
}

export function buildHours(
  now: number,
  measured: Map<number, number>,
  dayAhead: Map<number, number>,
  month: Map<number, number>
): HourPrice[] {
  const thisHour = floorHour(now);
  const hours: HourPrice[] = [];
  for (let i = -PAST_HOURS; i < FUTURE_HOURS; i++) {
    const t = thisHour + i * HOUR_MS;
    const real = i <= 0 ? measured.get(t) : undefined;
    const market = dayAhead.get(t);
    if (real !== undefined) {
      hours.push({ t, price: real, source: 'measured' });
    } else if (market !== undefined) {
      hours.push({ t, price: market, source: 'day-ahead' });
    } else {
      const price = typicalPrice(month, t);
      if (price !== null) hours.push({ t, price, source: 'typical' });
    }
  }
  return hours;
}

/** Every feed can fail alone, and the dashboard shows what is left. */
async function optional<T>(name: string, promise: Promise<T>): Promise<T | null> {
  try {
    return await promise;
  } catch (error) {
    console.error(`ComEd ${name} feed failed:`, error);
    return null;
  }
}

/** The past 30 full days. The address changes at midnight, so it is fetched once a day. */
async function getMonth(now: number): Promise<Map<number, number>> {
  const start = chicagoMidnight(now, -MONTH_DAYS);
  const end = chicagoMidnight(now) - 60_000;
  return toHourly(await get5MinutePrices(start, end, 'force-cache'));
}

export async function getBoard(): Promise<{ board: Board; month: [number, number][] }> {
  const now = Date.now();
  const [current, recent, todayAhead, tomorrowAhead, pastMonth] = await Promise.all([
    optional('current price', getCurrentHourAverage()),
    optional('5-minute', get5MinutePrices()),
    optional('day-ahead (today)', getDayAheadPrices(now)),
    optional('day-ahead (tomorrow)', getDayAheadPrices(chicagoMidnight(now, 1))),
    optional('30-day', getMonth(now)),
  ]);

  const recentHours = toHourly(recent ?? []);
  const month = new Map([...(pastMonth ?? []), ...recentHours]);
  const measured = new Map(recentHours);
  // Prices arrive a few minutes late, so just after the hour the latest one stands in.
  const thisHour = floorHour(now);
  if (current && !measured.has(thisHour) && now - current.millisUTC < HOUR_MS / 2) {
    measured.set(thisHour, current.price);
  }
  const dayAhead = new Map(
    [...(todayAhead ?? []), ...(tomorrowAhead ?? [])].map((p) => [p.millisUTC, p.price])
  );

  const midnight = chicagoMidnight(now);
  const today = (recent ?? []).filter((p) => p.millisUTC >= midnight).map((p) => p.price);

  return {
    board: {
      now,
      current: current && { price: current.price, timestamp: current.millisUTC },
      today: today.length
        ? {
            min: Math.min(...today),
            max: Math.max(...today),
            avg: today.reduce((a, b) => a + b, 0) / today.length,
          }
        : null,
      hours: buildHours(now, measured, dayAhead, month),
    },
    month: [...month].sort((a, b) => a[0] - b[0]),
  };
}
