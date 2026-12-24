// ComEd Hourly Pricing API client
// Docs: https://hourlypricing.comed.com/hp-api/

import { HOUR_MS, chicago, dayKey, fromChicago } from './time';

const BASE_URL = 'https://hourlypricing.comed.com';
const TIMEOUT_MS = 8000;

export interface PricePoint {
  millisUTC: number;
  price: number;
}

async function request(path: string, cache: RequestCache): Promise<Response> {
  const response = await fetch(`${BASE_URL}${path}`, {
    cache,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`ComEd API error ${response.status} for ${path}`);
  return response;
}

function parsePoints(data: unknown): PricePoint[] {
  if (!Array.isArray(data)) throw new Error('Unexpected response from the ComEd API');
  return data
    .map((item: { millisUTC: string; price: string }) => ({
      millisUTC: Number(item.millisUTC),
      price: Number(item.price),
    }))
    .filter((p) => Number.isFinite(p.millisUTC) && Number.isFinite(p.price))
    .sort((a, b) => a.millisUTC - b.millisUTC);
}

/** Average price of the current hour so far. */
export async function getCurrentHourAverage(): Promise<PricePoint> {
  const response = await request('/api?type=currenthouraverage', 'no-store');
  const [point] = parsePoints(await response.json());
  if (!point) throw new Error('ComEd returned no current price');
  return point;
}

/** 5-minute prices, oldest first. Without dates ComEd returns the last 24 hours. */
export async function get5MinutePrices(
  start?: number,
  end?: number,
  cache: RequestCache = 'no-store'
): Promise<PricePoint[]> {
  let path = '/api?type=5minutefeed';
  if (start !== undefined) path += `&datestart=${formatApiDate(start)}`;
  if (end !== undefined) path += `&dateend=${formatApiDate(end)}`;
  const response = await request(path, cache);
  return parsePoints(await response.json());
}

/**
 * Day-ahead market prices for the Chicago day that contains `day`, one per hour.
 * This is the feed behind the charts on ComEd's own site. It is undocumented, and
 * it is empty until the market results for that day are in.
 */
export async function getDayAheadPrices(day: number): Promise<PricePoint[]> {
  const response = await request(`/rrtp/ServletFeed?type=daynexttoday&date=${dayKey(day)}`, 'no-store');
  return parseDayAhead(await response.text());
}

// The feed is JavaScript, not JSON: [[Date.UTC(2026,11,24,0,0,0), 2.1], ...]
// The Date.UTC arguments are Chicago wall time, with months counted from 0, and
// they name the END of the hour, as ComEd's own tables do. We label hours by start.
export function parseDayAhead(text: string): PricePoint[] {
  const rows = text.matchAll(
    /Date\.UTC\((\d+),\s*(\d+),\s*(\d+),\s*(\d+)[^)]*\)\s*,\s*(-?\d*\.?\d+)/g
  );
  return Array.from(rows, ([, year, month, date, hour, price]) => ({
    millisUTC: fromChicago(Number(year), Number(month) + 1, Number(date), Number(hour)) - HOUR_MS,
    price: Number(price),
  }));
}

/** ComEd reads dates as YYYYMMDDhhmm in Chicago time. */
function formatApiDate(ms: number): string {
  const { hour, minute } = chicago(ms);
  return `${dayKey(ms)}${String(hour).padStart(2, '0')}${String(minute).padStart(2, '0')}`;
}
