import { formatPrice, priceLevel, type Board } from '@/lib/planner';
import { clockLabel, longDate, relativeDay } from '@/lib/time';

const LATE_MS = 30 * 60_000;

const cardClasses = {
  green: 'text-green-700 dark:text-green-400 bg-green-500/10',
  yellow: 'text-yellow-700 dark:text-yellow-400 bg-yellow-500/10',
  red: 'text-red-700 dark:text-red-400 bg-red-500/10',
};

function verdict(price: number): string {
  if (price < 0) return 'Power costs less than nothing right now.';
  if (price < 3) return 'Power is cheap right now.';
  if (price < 6) return 'Power is about average right now.';
  return 'Power is expensive right now.';
}

export default function PriceNow({ board, offline }: { board: Board; offline: boolean }) {
  const { current, today, now } = board;

  if (!current) {
    return (
      <section className="p-6 bg-red-50 dark:bg-red-900/20 rounded-2xl text-red-700 dark:text-red-400">
        <h1 className="text-xl font-semibold">ComEd is not sending the current price.</h1>
        <p className="mt-1 text-sm">This page checks again every minute.</p>
      </section>
    );
  }

  const late = offline || now - current.timestamp > LATE_MS;
  const time = `${clockLabel(current.timestamp)} ${relativeDay(current.timestamp, now)}`;

  return (
    <section className={`p-6 sm:p-8 rounded-2xl ${cardClasses[priceLevel(current.price)]}`}>
      <p className="text-sm">{longDate(now)}</p>
      <h1 className="mt-1 text-xl sm:text-2xl font-semibold text-balance">{verdict(current.price)}</h1>
      <div className="mt-4 flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <p className="text-6xl font-bold tracking-tight">
            {formatPrice(current.price)}
            <span className="ml-1 text-xl font-medium tracking-normal">per kWh</span>
          </p>
          <p className="mt-2 text-sm">
            {late
              ? `Last price we have, from ${time}. ${offline ? 'You may be offline.' : "ComEd's feed is running late."}`
              : `Average for the hour, as of ${time}, Chicago time`}
          </p>
        </div>
        {today && (
          <dl className="flex gap-6 text-sm">
            {[
              ['Low today', today.min],
              ['Average', today.avg],
              ['High today', today.max],
            ].map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd className="text-xl font-semibold">{formatPrice(value as number)}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
    </section>
  );
}
