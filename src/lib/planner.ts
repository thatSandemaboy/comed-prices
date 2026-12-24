// Pure pricing logic shared by the server and the browser.

import { HOUR_MS } from './time';

export type PriceSource = 'measured' | 'day-ahead' | 'typical';

export interface HourPrice {
  t: number; // start of the hour, epoch ms
  price: number; // cents per kWh
  source: PriceSource;
}

export interface Board {
  now: number;
  current: { price: number; timestamp: number } | null;
  today: { min: number; max: number; avg: number } | null;
  hours: HourPrice[];
}

export type Level = 'green' | 'yellow' | 'red';

export function priceLevel(price: number): Level {
  if (price < 3) return 'green';
  if (price < 6) return 'yellow';
  return 'red';
}

// Typical figures for a home. The planner lets people replace both numbers.
export const ACTIVITIES = {
  ev_charging: { name: 'EV charging', task: 'Charge the car', hours: 8, kwh: 30 },
  laundry: { name: 'Laundry', task: 'Run the laundry', hours: 1.5, kwh: 3.5 },
  dishwasher: { name: 'Dishwasher', task: 'Run the dishwasher', hours: 1, kwh: 1.2 },
  water_heater: { name: 'Water heater', task: 'Heat the water', hours: 1, kwh: 4.5 },
  hvac_precool: { name: 'Pre-cool or pre-heat', task: 'Pre-cool or pre-heat the house', hours: 2, kwh: 6 },
  pool_pump: { name: 'Pool pump', task: 'Run the pool pump', hours: 4, kwh: 6 },
} as const;

export type ActivityKey = keyof typeof ACTIVITIES;

/**
 * Cost in cents of drawing `kwh` evenly from `start` for `duration` hours,
 * or null when part of the run falls in an hour with no price.
 */
export function runCost(hours: HourPrice[], start: number, duration: number, kwh: number): number | null {
  const end = start + duration * HOUR_MS;
  let covered = 0;
  let cost = 0;
  for (const h of hours) {
    const overlap = Math.min(end, h.t + HOUR_MS) - Math.max(start, h.t);
    if (overlap <= 0) continue;
    covered += overlap;
    cost += (overlap / HOUR_MS) * (kwh / duration) * h.price;
  }
  return covered >= end - start - 1 ? cost : null;
}

export interface Start {
  t: number;
  cost: number;
}

/** Every start worth offering: right now, then each full hour of the next 24. */
export function possibleStarts(hours: HourPrice[], now: number, duration: number, kwh: number): Start[] {
  const nextHour = Math.floor(now / HOUR_MS) * HOUR_MS + HOUR_MS;
  const times = [now, ...Array.from({ length: 24 }, (_, i) => nextHour + i * HOUR_MS)];
  return times.flatMap((t) => {
    const cost = runCost(hours, t, duration, kwh);
    return cost === null ? [] : [{ t, cost }];
  });
}

/** The cheapest start. On a tie the earlier one wins, so nobody waits for nothing. */
export function cheapestStart(starts: Start[]): Start | null {
  let best: Start | null = null;
  for (const s of starts) {
    if (!best || s.cost < best.cost - 0.005) best = s;
  }
  return best;
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** An amount of money given in cents: "4.2¢", "38¢", "$1.20". */
export function formatMoney(cents: number): string {
  const abs = Math.abs(cents);
  if (abs < 0.05) return '0¢';
  const sign = cents < 0 ? '−' : '';
  if (abs < 9.95) return `${sign}${abs.toFixed(1)}¢`;
  if (abs < 99.5) return `${sign}${Math.round(abs)}¢`;
  return `${sign}$${(abs / 100).toFixed(2)}`;
}

/** A price per kWh, without the unit: "2.1¢". */
export function formatPrice(price: number): string {
  const text = Math.abs(price).toFixed(1);
  return `${price < 0 && text !== '0.0' ? '−' : ''}${text}¢`;
}
