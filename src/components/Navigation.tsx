import Link from 'next/link';

export default function Navigation() {
  return (
    <nav className="border-b border-zinc-200 dark:border-zinc-800">
      <div className="max-w-4xl mx-auto px-4 flex items-center h-14">
        <Link href="/" className="font-bold text-lg flex items-center gap-2">
          <span className="text-2xl" aria-hidden>⚡</span>
          ComEd Prices
        </Link>
      </div>
    </nav>
  );
}
