# ComEd Hourly Pricing App

Shows the price of electricity on ComEd's Hourly Pricing plan right now, and works out the cheapest time to charge the car, run the laundry or heat the water. Live at [comed-three.vercel.app](https://comed-three.vercel.app).

## Why This Exists

ComEd hourly pricing rewards people who can shift flexible electricity use away from expensive hours. This app turns a noisy price feed into one answer: when to press start, and what waiting saves.

## Features

- **Price now**: the current hour's price, with today's low, average and high
- **Planner**: pick an appliance, or enter your own hours and kWh, and see the cheapest start in the next 24 hours, its cost, and what starting now would cost instead
- **Day-ahead forecast**: market prices for the rest of today, and for tomorrow once they are published in the afternoon
- **Calendar reminder**: a calendar file with an alarm at the chosen start time, with no account needed
- **30-day price map**: every hour of the last month, including the hours when the price fell below zero
- **PWA**: installs on a phone, and shows the last loaded prices when offline

Price alerts by email and push exist in the code but are not finished, so the site does not offer them.

## Quick Start

```bash
# Install dependencies
npm install

# Create data directory
mkdir -p data

# Start development server
npm run dev

# Run the tests
npm test

# Optional: collect prices into SQLite
npm run worker
```

## Environment Variables

Copy `.env.example` to `.env.local` and configure:

```bash
# Database path (defaults to ./data/comed.db)
DATABASE_PATH=./data/comed.db

# App URL (for magic links)
NEXT_PUBLIC_APP_URL=http://localhost:3000

# Email notifications (optional)
RESEND_API_KEY=your_resend_api_key
FROM_EMAIL=alerts@yourdomain.com

# Push notifications (optional)
# Generate keys with: npm run generate-vapid
VAPID_PUBLIC_KEY=
VAPID_PRIVATE_KEY=
VAPID_SUBJECT=mailto:admin@example.com
```

## How It Works

The page and `GET /api/board` both call `getBoard()` in `src/lib/board.ts`, which reads ComEd's feeds and fills each hour with the best price available:

1. The measured 5-minute prices, averaged over the hour
2. The day-ahead market price
3. The median for the same hour on the same kind of day (weekday or weekend) over the last 30 days

Two details are easy to get wrong:

- **Hours are Chicago hours.** Servers run on UTC, so all clock math goes through `src/lib/time.ts`.
- **The day-ahead feed labels each hour by its end**, as ComEd's own tables do. `parseDayAhead` moves it back an hour to line up with the 5-minute prices. The feed is the undocumented one behind ComEd's charts.

The dashboard needs no database. The optional worker in `worker/` collects prices into SQLite every 5 minutes and checks alerts.

## API

- `GET /api/board`: current price, today's range, and hourly prices from 4 hours ago to 35 hours ahead
- `GET /api/reminder?activity=laundry&start=<epoch ms>&minutes=90`: a calendar file

## Tech Stack

- **Framework**: Next.js 16 with TypeScript
- **Database**: SQLite (via better-sqlite3), for the worker only
- **Notifications**: Web Push API + Resend (email)
- **Styling**: Tailwind CSS

## Deployment

### Frontend (Vercel)

```bash
npm run build
# Deploy to Vercel
```

### Background Worker (Railway/any Node.js host)

```bash
npm run worker
```

## Price Levels

- **Under 3¢/kWh**: cheap
- **3 to 6¢/kWh**: average
- **Over 6¢/kWh**: expensive

## License

MIT
