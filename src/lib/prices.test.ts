import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHours, toHourly } from './board';
import { parseDayAhead } from './comed-api';
import { cheapestStart, formatMoney, formatPrice, possibleStarts, runCost, type HourPrice } from './planner';
import { HOUR_MS, chicago, chicagoMidnight, clockLabel, fromChicago, relativeDay } from './time';

const noon = Date.UTC(2026, 11, 24, 18); // noon in Chicago
const flat = (prices: number[]): HourPrice[] =>
  prices.map((price, i) => ({ t: noon + i * HOUR_MS, price, source: 'day-ahead' }));

test('hours are Chicago hours, whatever the server clock says', () => {
  assert.equal(clockLabel(noon), '12 PM');
  assert.equal(clockLabel(Date.UTC(2026, 6, 1, 5)), '12 AM'); // daylight time
  assert.equal(chicagoMidnight(noon), Date.UTC(2026, 11, 24, 6));
  assert.equal(relativeDay(Date.UTC(2026, 11, 25, 5), noon), 'today');
  assert.equal(relativeDay(Date.UTC(2026, 11, 25, 6), noon), 'tomorrow');
});

test('days that change the clocks have 23 and 25 hours', () => {
  const length = (month: number, day: number) =>
    (fromChicago(2026, month, day + 1) - fromChicago(2026, month, day)) / HOUR_MS;
  assert.equal(length(3, 8), 23);
  assert.equal(length(11, 1), 25);
});

test('the day-ahead feed names the end of each hour', () => {
  const [first, second] = parseDayAhead('[[Date.UTC(2026,11,24,13,0,0), 2.1], [Date.UTC(2026,11,24,14,0,0), -0.4]]');
  assert.deepEqual(first, { millisUTC: noon, price: 2.1 });
  assert.equal(chicago(second.millisUTC).hour, 13);
  assert.equal(second.price, -0.4);
  assert.deepEqual(parseDayAhead('[]\n'), []);
});

test('5-minute prices average into the hour they fall in', () => {
  const hourly = toHourly([
    { millisUTC: noon, price: 1 },
    { millisUTC: noon + 55 * 60_000, price: 3 },
    { millisUTC: noon + HOUR_MS, price: 9 },
  ]);
  assert.deepEqual([...hourly.values()], [2, 9]);
});

test('measured prices win, then the forecast, then the usual price', () => {
  const lastWeek = new Map(
    Array.from({ length: 24 * 14 }, (_, i) => [noon - (i + 24) * HOUR_MS, 5] as [number, number])
  );
  const hours = buildHours(
    noon + 1,
    new Map([[noon, 1]]),
    new Map([[noon, 2], [noon + HOUR_MS, 2]]),
    lastWeek
  );
  const at = (t: number) => hours.find((h) => h.t === t);
  assert.deepEqual(at(noon), { t: noon, price: 1, source: 'measured' });
  assert.equal(at(noon + HOUR_MS)?.source, 'day-ahead');
  assert.deepEqual(at(noon + 2 * HOUR_MS), { t: noon + 2 * HOUR_MS, price: 5, source: 'typical' });
});

test('a run is priced by the part of each hour it uses', () => {
  const hours = flat([2, 4, 10]);
  assert.equal(runCost(hours, noon, 2, 10), 30);
  assert.equal(runCost(hours, noon + HOUR_MS / 2, 1, 10), 30);
  assert.equal(runCost(hours, noon + 2 * HOUR_MS, 2, 10), null); // runs past the last price
});

test('the cheapest start is found, and ties go to the earlier one', () => {
  const pick = (prices: number[]) => cheapestStart(possibleStarts(flat(prices), noon, 1, 1))?.t;
  assert.equal(pick([3, 2, 1, 4]), noon + 2 * HOUR_MS);
  assert.equal(pick([2, 2, 2]), noon);
  assert.equal(pick([3, -1, 2]), noon + HOUR_MS);
  assert.equal(pick([]), undefined);
});

test('money reads naturally', () => {
  assert.equal(formatMoney(4.23), '4.2¢');
  assert.equal(formatMoney(38.4), '38¢');
  assert.equal(formatMoney(120), '$1.20');
  assert.equal(formatMoney(-12), '−12¢');
  assert.equal(formatPrice(-0.04), '0.0¢');
});
