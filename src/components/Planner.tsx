'use client';

import { useState } from 'react';
import {
  ACTIVITIES,
  cheapestStart,
  formatMoney,
  formatPrice,
  possibleStarts,
  type ActivityKey,
  type Board,
} from '@/lib/planner';
import { HOUR_MS, clockLabel, relativeDay } from '@/lib/time';
import HourChart from './HourChart';

const WORTH_WAITING_CENTS = 1;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function NumberField({ label, unit, value, min, max, step, onChange }: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}) {
  const [text, setText] = useState(String(value));
  return (
    <label className="flex items-center gap-2 text-sm text-zinc-600 dark:text-zinc-400">
      {label}
      <input
        type="number"
        inputMode="decimal"
        value={text}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          setText(e.target.value);
          const next = Number(e.target.value);
          if (next >= min && next <= max) onChange(next);
        }}
        onBlur={() => {
          const next = clamp(Number(text) || value, min, max);
          setText(String(next));
          onChange(next);
        }}
        className="w-20 px-2 py-1.5 rounded-lg border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-base text-zinc-900 dark:text-white"
      />
      {unit}
    </label>
  );
}

export default function Planner({ board }: { board: Board }) {
  const [activity, setActivity] = useState<ActivityKey>('ev_charging');
  const [duration, setDuration] = useState<number>(ACTIVITIES.ev_charging.hours);
  const [kwh, setKwh] = useState<number>(ACTIVITIES.ev_charging.kwh);
  const [picked, setPicked] = useState<number | null>(null); // null follows the cheapest start

  function choose(key: ActivityKey) {
    setActivity(key);
    setDuration(ACTIVITIES[key].hours);
    setKwh(ACTIVITIES[key].kwh);
    setPicked(null);
  }

  const { hours, now } = board;
  const starts = possibleStarts(hours, now, duration, kwh);
  const best = cheapestStart(starts);

  if (!best) {
    return (
      <section>
        <h2 className="text-xl font-semibold">When should I run it?</h2>
        <p className="mt-2 text-zinc-600 dark:text-zinc-400">
          ComEd is not sending enough prices to plan with. This page checks again every minute.
        </p>
      </section>
    );
  }

  const immediate = starts[0];
  // A picked hour that has begun since then means "now".
  const chosen = picked === null ? best : (starts.findLast((s) => s.t <= Math.max(picked, now)) ?? immediate);
  const worst = starts.reduce((a, b) => (b.cost > a.cost ? b : a));
  const saving = immediate.cost - best.cost;
  const worthWaiting = saving >= WORTH_WAITING_CENTS;
  const { name, task } = ACTIVITIES[activity];

  const when = (t: number) => (t === now ? 'now' : `${clockLabel(t)} ${relativeDay(t, now)}`);

  let headline: string;
  let detail: string;
  if (chosen !== best) {
    const extra = chosen.cost - best.cost;
    headline = `Starting ${chosen.t === now ? 'now' : `at ${when(chosen.t)}`} costs about ${formatMoney(chosen.cost)}.`;
    detail =
      extra < WORTH_WAITING_CENTS
        ? 'That is within a cent of the cheapest time.'
        : `That is ${formatMoney(extra)} more than ${best.t === now ? 'starting now' : `the cheapest time, ${when(best.t)}`}.`;
  } else if (best.t === now) {
    headline = `${task} now.`;
    detail = `It costs about ${formatMoney(best.cost)}, and no start in the next 24 hours looks cheaper.`;
  } else if (!worthWaiting) {
    headline = 'Run it whenever you like.';
    detail = `Waiting until ${when(best.t)} saves less than a cent.`;
  } else {
    headline = `${task} at ${when(best.t)}.`;
    detail = `It costs about ${formatMoney(best.cost)}, which is ${formatMoney(saving)} less than starting now.`;
  }

  const reminder = `/api/reminder?activity=${activity}&start=${chosen.t}&minutes=${Math.round(duration * 60)}`;

  return (
    <section>
      <h2 className="text-xl font-semibold">When should I run it?</h2>

      <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="What to run">
        {(Object.keys(ACTIVITIES) as ActivityKey[]).map((key) => (
          <button
            key={key}
            type="button"
            aria-pressed={key === activity}
            onClick={() => choose(key)}
            className={`px-4 py-2 rounded-full text-sm font-medium transition-colors ${
              key === activity
                ? 'bg-blue-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700'
            }`}
          >
            {ACTIVITIES[key].name}
          </button>
        ))}
      </div>

      <div className="mt-4 bg-zinc-50 dark:bg-zinc-900 rounded-2xl p-4 sm:p-6">
        <div className="min-h-20" aria-live="polite">
          <p className="text-2xl font-bold tracking-tight text-balance">{headline}</p>
          <p className="mt-1 text-zinc-600 dark:text-zinc-400">{detail}</p>
        </div>

        <div className="mt-4">
          <HourChart hours={hours} now={now} start={chosen.t} duration={duration} onPick={setPicked} />
        </div>

        <label className="mt-4 block text-sm text-zinc-600 dark:text-zinc-400">
          <span className="flex justify-between">
            <span>Start time</span>
            <span className="font-medium text-zinc-900 dark:text-white">{when(chosen.t)}</span>
          </span>
          <input
            type="range"
            min={0}
            max={starts.length - 1}
            value={starts.indexOf(chosen)}
            onChange={(e) => setPicked(starts[Number(e.target.value)].t)}
            aria-valuetext={`${when(chosen.t)}, about ${formatMoney(chosen.cost)}`}
            className="mt-2 w-full accent-blue-600"
          />
        </label>

        <dl className="mt-4 grid grid-cols-3 gap-2 sm:gap-3">
          {[
            { label: 'Start now', start: immediate },
            { label: 'Cheapest', start: best },
            { label: 'Priciest', start: worst },
          ].map(({ label, start }) => (
            <div key={label} className="rounded-xl bg-white dark:bg-zinc-800 p-3 sm:p-4">
              <dt className="text-xs text-zinc-500 dark:text-zinc-400">{label}</dt>
              <dd className="text-xl font-semibold">{formatMoney(start.cost)}</dd>
              <dd className="text-xs text-zinc-500 dark:text-zinc-400">{when(start.t)}</dd>
            </div>
          ))}
        </dl>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-x-5 gap-y-2" key={activity}>
            <NumberField label="Runs for" unit="hours" value={duration} min={0.5} max={12} step={0.5} onChange={setDuration} />
            <NumberField label="Uses" unit="kWh" value={kwh} min={0.1} max={150} step={0.1} onChange={setKwh} />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {chosen !== best && (
              <button
                type="button"
                onClick={() => setPicked(null)}
                className="px-4 py-2 rounded-lg text-sm font-medium text-blue-700 dark:text-blue-400 hover:bg-blue-500/10"
              >
                Back to cheapest
              </button>
            )}
            {chosen.t !== now && (
              <a
                href={reminder}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
              >
                Add reminder to calendar
              </a>
            )}
          </div>
        </div>

        <details className="mt-5 text-sm">
          <summary className="cursor-pointer text-zinc-600 dark:text-zinc-400">Every hour as a table</summary>
          <table className="mt-2 w-full max-w-md">
            <thead className="text-left text-zinc-500 dark:text-zinc-400">
              <tr>
                <th className="py-1 font-medium">Hour starting</th>
                <th className="py-1 font-medium">Per kWh</th>
                <th className="py-1 font-medium">Source</th>
              </tr>
            </thead>
            <tbody>
              {hours
                .filter((h) => h.t + HOUR_MS > now)
                .map((h) => (
                  <tr key={h.t} className="border-t border-zinc-200 dark:border-zinc-800">
                    <td className="py-1">{clockLabel(h.t)} {relativeDay(h.t, now)}</td>
                    <td className="py-1 tabular-nums">{formatPrice(h.price)}</td>
                    <td className="py-1">
                      {{ measured: 'Measured', 'day-ahead': 'Forecast', typical: 'Usual price' }[h.source]}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </details>
      </div>

      <p className="mt-3 text-sm text-zinc-500 dark:text-zinc-400">
        {name} is set to a typical home&apos;s use, so change the hours and kWh to match yours. Costs cover the
        hourly energy price only. Delivery, taxes and other charges on a ComEd bill are extra.
      </p>
    </section>
  );
}
