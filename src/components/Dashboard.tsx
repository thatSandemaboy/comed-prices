'use client';

import { useEffect, useState } from 'react';
import type { Board } from '@/lib/planner';
import Planner from './Planner';
import PriceNow from './PriceNow';

const REFRESH_MS = 60_000;

/** Starts from the prices the server rendered, then keeps them fresh. */
export default function Dashboard({ initial }: { initial: Board }) {
  const [board, setBoard] = useState(initial);
  const [offline, setOffline] = useState(false);

  useEffect(() => {
    async function refresh() {
      if (document.hidden) return;
      try {
        const response = await fetch('/api/board');
        if (!response.ok) throw new Error(`Status ${response.status}`);
        setBoard(await response.json());
        setOffline(false);
      } catch {
        setOffline(true);
        setBoard((last) => ({ ...last, now: Date.now() }));
      }
    }

    // A page restored from the offline cache can be hours old.
    if (Date.now() - initial.now > REFRESH_MS) refresh();
    const interval = setInterval(refresh, REFRESH_MS);
    document.addEventListener('visibilitychange', refresh);
    return () => {
      clearInterval(interval);
      document.removeEventListener('visibilitychange', refresh);
    };
  }, [initial]);

  return (
    <>
      <PriceNow board={board} offline={offline} />
      <Planner board={board} />
    </>
  );
}
