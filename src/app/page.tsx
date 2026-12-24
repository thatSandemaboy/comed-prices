import Dashboard from '@/components/Dashboard';
import MonthMap from '@/components/MonthMap';
import Navigation from '@/components/Navigation';
import { getBoard } from '@/lib/board';

export const dynamic = 'force-dynamic';

const linkClass = 'underline underline-offset-2 hover:text-zinc-900 dark:hover:text-white';

export default async function Home() {
  const { board, month } = await getBoard();

  return (
    <div className="min-h-screen bg-white dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100">
      <Navigation />
      <main className="max-w-4xl mx-auto px-4 py-6 sm:py-8 space-y-10">
        <p className="max-w-2xl text-zinc-600 dark:text-zinc-400">
          On ComEd&apos;s Hourly Pricing plan in northern Illinois, the price of electricity changes every
          hour. This page shows the price now and the cheapest time to run the big stuff.
        </p>
        <Dashboard initial={board} />
        <MonthMap month={month} />
      </main>
      <footer className="max-w-4xl mx-auto px-4 pb-10 text-sm text-zinc-500 dark:text-zinc-400">
        <p>
          Prices come from{' '}
          <a className={linkClass} href="https://hourlypricing.comed.com/live-prices/">
            ComEd Hourly Pricing
          </a>
          . Forecasts are day-ahead market prices, and the real price can differ. This is a personal project,
          not a ComEd product.{' '}
          <a className={linkClass} href="https://github.com/thatSandemaboy/comed-prices">
            Source code
          </a>
        </p>
      </footer>
    </div>
  );
}
