import { formatPrice, median } from '@/lib/planner';
import { chicago, dayKey, hourLabel, shortDate } from '@/lib/time';

// One blue ramp, light for cheap. Hours below zero get an outline instead of a fill.
const STEPS = [
  { below: 0, label: 'Below 0¢', className: 'border border-green-600 dark:border-green-400' },
  { below: 2, label: '0 to 2¢', className: 'bg-blue-100 dark:bg-blue-950' },
  { below: 3, label: '2 to 3¢', className: 'bg-blue-300 dark:bg-blue-900' },
  { below: 4.5, label: '3 to 4.5¢', className: 'bg-blue-500 dark:bg-blue-700' },
  { below: 6, label: '4.5 to 6¢', className: 'bg-blue-700 dark:bg-blue-500' },
  { below: Infinity, label: 'Over 6¢', className: 'bg-blue-950 dark:bg-blue-200' },
];

const HOURS = Array.from({ length: 24 }, (_, i) => i);

export default function MonthMap({ month }: { month: [number, number][] }) {
  if (month.length < 24 * 7) return null;

  const days = new Map<string, { label: string; prices: (number | undefined)[] }>();
  const byHour: number[][] = HOURS.map(() => []);
  for (const [t, price] of month) {
    const { hour } = chicago(t);
    const key = dayKey(t);
    let day = days.get(key);
    if (!day) days.set(key, (day = { label: shortDate(t), prices: [] }));
    day.prices[hour] = price;
    byHour[hour].push(price);
  }

  const usual = byHour.map((prices) => (prices.length ? median(prices) : Infinity));
  const cheapest = usual.indexOf(Math.min(...usual));
  const finite = usual.map((p) => (p === Infinity ? -Infinity : p));
  const priciest = finite.indexOf(Math.max(...finite));
  const negative = month.filter(([, price]) => price < 0).length;
  const [peakTime, peakPrice] = month.reduce((a, b) => (b[1] > a[1] ? b : a));

  return (
    <section>
      <h2 className="text-xl font-semibold">The last 30 days, hour by hour</h2>
      <p className="mt-2 max-w-2xl text-zinc-600 dark:text-zinc-400">
        The hour from {hourLabel(cheapest)} was usually the cheapest, at {formatPrice(usual[cheapest])}, and
        the hour from {hourLabel(priciest)} the priciest, at {formatPrice(usual[priciest])}. The highest hour
        reached {formatPrice(peakPrice)} on {shortDate(peakTime)} at {hourLabel(chicago(peakTime).hour)}.
        {negative > 0 &&
          ` In ${negative} ${negative === 1 ? 'hour' : 'hours'} the price fell below zero, so using power earned a credit.`}
      </p>

      <table className="mt-4 w-full table-fixed border-separate border-spacing-px sm:border-spacing-0.5">
        <caption className="sr-only">Average price per kWh for each hour of the last 30 days</caption>
        <thead>
          <tr className="text-[11px] text-zinc-500 dark:text-zinc-400">
            <th className="w-12 sm:w-24">
              <span className="sr-only">Day</span>
            </th>
            {HOURS.map((hour) => (
              <th key={hour} scope="col" className="p-0 text-left font-normal whitespace-nowrap">
                {hour % 6 === 0 ? <span className="block w-0">{hourLabel(hour)}</span> : <span className="sr-only">{hourLabel(hour)}</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from(days.values())
            .reverse()
            .map(({ label, prices }) => (
              <tr key={label}>
                <th scope="row" className="p-0 text-left text-[11px] leading-none font-normal whitespace-nowrap text-zinc-500 dark:text-zinc-400">
                  <span className="max-sm:hidden">{label.slice(0, 4)}</span>
                  {label.slice(4)}
                </th>
                {HOURS.map((hour) => {
                  const price = prices[hour];
                  if (price === undefined) return <td key={hour} className="p-0" />;
                  return (
                    <td key={hour} className="p-0" title={`${label}, ${hourLabel(hour)}: ${formatPrice(price)}`}>
                      <div className={`h-3.5 rounded-xs ${STEPS.find((s) => price < s.below)!.className}`}>
                        <span className="sr-only">{formatPrice(price)}</span>
                      </div>
                    </td>
                  );
                })}
              </tr>
            ))}
        </tbody>
      </table>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
        {STEPS.map((step) => (
          <li key={step.label} className="flex items-center gap-1.5">
            <span className={`size-3 rounded-xs ${step.className}`} />
            {step.label}
          </li>
        ))}
      </ul>
    </section>
  );
}
