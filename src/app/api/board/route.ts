import { NextResponse } from 'next/server';
import { getBoard } from '@/lib/board';

export const dynamic = 'force-dynamic';

/** Everything the dashboard refreshes. Shared between visitors for 30 seconds. */
export async function GET() {
  const { board } = await getBoard();
  if (!board.current && board.hours.length === 0) {
    return NextResponse.json({ error: 'ComEd is not sending prices' }, { status: 502 });
  }
  return NextResponse.json(board, { headers: { 'Cache-Control': 'public, max-age=0, s-maxage=30' } });
}
