import { NextRequest, NextResponse } from 'next/server';
import { ACTIVITIES, type ActivityKey } from '@/lib/planner';

const DAY_MS = 86_400_000;

function icsDate(ms: number): string {
  return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, '');
}

/** A calendar event with an alarm at the moment to press start. */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const key = params.get('activity') ?? '';
  const start = Number(params.get('start'));
  const minutes = Number(params.get('minutes'));
  const now = Date.now();

  if (
    !Object.hasOwn(ACTIVITIES, key) ||
    !Number.isInteger(start) ||
    Math.abs(start - now) > 3 * DAY_MS ||
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 24 * 60
  ) {
    return NextResponse.json({ error: 'Invalid reminder' }, { status: 400 });
  }

  const { task } = ACTIVITIES[key as ActivityKey];
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ComEd Prices//Planner//EN',
    'BEGIN:VEVENT',
    `UID:${key}-${start}@comed-prices`,
    `DTSTAMP:${icsDate(now)}`,
    `DTSTART:${icsDate(start)}`,
    `DTEND:${icsDate(start + minutes * 60_000)}`,
    `SUMMARY:${task}`,
    'DESCRIPTION:Picked from the hourly ComEd prices. Check the current price before you start.',
    `URL:${request.nextUrl.origin}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'TRIGGER:PT0S',
    `DESCRIPTION:${task}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];

  return new NextResponse(lines.join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': `attachment; filename="${key.replace('_', '-')}.ics"`,
      'Cache-Control': 'no-store',
    },
  });
}
