'use client';

import { useState } from 'react';
import { formatPrice, priceLevel, type HourPrice } from '@/lib/planner';
import { HOUR_MS, chicago, clockLabel, hourLabel, relativeDay } from '@/lib/time';

const HEIGHT = 176;

const barClasses = {
  green: 'bg-green-600',
  yellow: 'bg-yellow-600',
  red: 'bg-red-600',
};

const sourceNames = {
  measured: 'measured',
  'day-ahead': 'day-ahead forecast',
  typical: 'usual price for that hour',
};

const sourceOpacity = { measured: '', 'day-ahead': 'opacity-65', typical: 'opacity-35' };

interface Props {
  hours: HourPrice[];
  now: number;
  start: number;
  duration: number;
  onPick: (t: number) => void;
}

export default function HourChart({ hours, now, start, duration, onPick }: Props) {
  const [hovered, setHovered] = useState<HourPrice | null>(null);

  const prices = hours.map((h) => h.price);
  const top = Math.max(4, ...prices);
  const bottom = Math.min(0, ...prices);
  const scale = HEIGHT / (top - bottom);
  const zero = -bottom * scale; // distance of the zero line from the floor

  const first = hours[0].t;
  const span = hours[hours.length - 1].t + HOUR_MS - first;
  const percent = (t: number) => `${((t - first) / span) * 100}%`;
  const end = start + duration * HOUR_MS;

  const sources = [...new Set(hours.map((h) => h.source))];

  return (
    <div>
      <p className="h-5 text-sm text-zinc-600 dark:text-zinc-400" aria-hidden>
        {hovered
          ? `${clockLabel(hovered.t)} ${relativeDay(hovered.t, now)}: ${formatPrice(hovered.price)}, ${sourceNames[hovered.source]}`
          : 'Pick an hour to price a start then.'}
      </p>

      <div className="relative mt-3" onPointerLeave={() => setHovered(null)} aria-hidden>
        {/* The run */}
        <div
          className="absolute -top-1 bottom-6 rounded-md bg-blue-500/15 border-x-2 border-blue-600 dark:border-blue-400 transition-[left,width] duration-200 motion-reduce:transition-none"
          style={{ left: percent(start), width: `${((end - start) / span) * 100}%` }}
        />

        {/* Level lines */}
        {[3, 6].filter((level) => level < top).map((level) => (
          <div
            key={level}
            className="absolute inset-x-0 border-t border-zinc-300 dark:border-zinc-700"
            style={{ top: HEIGHT - zero - level * scale }}
          >
            <span className="absolute right-0 -top-4 text-[11px] text-zinc-500 dark:text-zinc-400">{level}¢</span>
          </div>
        ))}

        <div className="relative flex" style={{ height: HEIGHT }}>
          {hours.map((h) => {
            const size = Math.max(2, Math.abs(h.price) * scale);
            const selectable = h.t + HOUR_MS > now;
            return (
              <div
                key={h.t}
                className={`relative h-full flex-1 ${selectable ? 'cursor-pointer' : ''} ${
                  hovered?.t === h.t ? 'bg-zinc-500/15' : ''
                }`}
                onPointerEnter={() => setHovered(h)}
                onClick={() => selectable && onPick(Math.max(h.t, now))}
              >
                <div
                  className={`absolute inset-x-px ${h.price < 0 ? 'rounded-b' : 'rounded-t'} ${
                    barClasses[priceLevel(h.price)]
                  } ${sourceOpacity[h.source]}`}
                  style={{ bottom: h.price < 0 ? zero - size : zero, height: size }}
                />
              </div>
            );
          })}
        </div>

        {/* Now */}
        <div
          className="absolute top-0 w-px bg-zinc-900 dark:bg-white pointer-events-none"
          style={{ left: percent(now), height: HEIGHT }}
        />

        {/* Hours */}
        <div className="relative h-6 border-t border-zinc-300 dark:border-zinc-700 text-[11px] text-zinc-500 dark:text-zinc-400">
          {hours
            .filter((h) => chicago(h.t).hour % 6 === 0)
            .map((h) => (
              <span
                key={h.t}
                className="absolute top-1 border-l border-zinc-300 dark:border-zinc-700 pl-1 whitespace-nowrap"
                style={{ left: percent(h.t) }}
              >
                {hourLabel(chicago(h.t).hour)}
              </span>
            ))}
        </div>
      </div>

      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-600 dark:text-zinc-400">
        {(['green', 'yellow', 'red'] as const).map((level, i) => (
          <li key={level} className="flex items-center gap-1.5">
            <span className={`size-2.5 rounded-full ${barClasses[level]}`} />
            {['Under 3¢, cheap', '3 to 6¢, average', 'Over 6¢, expensive'][i]}
          </li>
        ))}
        {sources.includes('day-ahead') && <li>Lighter: day-ahead forecast</li>}
        {sources.includes('typical') && <li>Lightest: usual price for that hour</li>}
      </ul>
      {sources.includes('typical') && (
        <p className="mt-2 text-xs text-zinc-600 dark:text-zinc-400">
          The forecast for tomorrow usually arrives in the late afternoon. Until then, those hours show the
          median of the last 30 days, so check back before you plan around them.
        </p>
      )}
    </div>
  );
}
