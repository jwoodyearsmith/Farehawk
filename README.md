# Farehawk

A personal flight + accommodation deal finder. Tracks personal-item flight fares and best-value stays, alerts you on Telegram when prices drop, and can optimise a combined flight+stay package against one total trip budget.

**Status: freshly scaffolded, not yet run against live API keys.** This machine has no Node.js installed, so the code below has been reviewed by hand but not built or executed. Before relying on it, run it locally and sanity-check real responses — see "Known gaps" below for the specific things most likely to need adjustment.

## Setup

```bash
npm install
cp .env.example .env   # fill in the keys below
```

### Required: Amadeus for Developers (free)
1. Sign up at https://developers.amadeus.com
2. Create an app in the "Self-Service" tier — this gives you `AMADEUS_CLIENT_ID` / `AMADEUS_CLIENT_SECRET` for the **test** environment, free, no business verification required.
3. The test environment has sparse/synthetic data for some routes — if a search comes back empty, that's often the sandbox, not a bug. Moving to `AMADEUS_ENV=production` requires switching to a paid key once you're past the free quota.

### Optional but recommended: Travelpayouts / Hotellook
1. Sign up at https://www.travelpayouts.com (free affiliate account).
2. Request a Hotellook API token from their support/docs — this is a manual step, not instant self-service.
3. Set `TRAVELPAYOUTS_TOKEN` and `TRAVELPAYOUTS_MARKER` (your affiliate marker, used in booking links).
4. Without this, accommodation search still works off Amadeus's hotel inventory alone — narrower coverage but functional.

### Optional: Telegram alerts
1. Create a bot via [@BotFather](https://t.me/BotFather), grab the token.
2. Message [@userinfobot](https://t.me/userinfobot) to get your numeric chat ID.
3. Set `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID`. Without these, alerts just log to console instead of failing.

## Web UI

```bash
npm run web
```

Then open http://localhost:3000. It's a single-page app served from `public/` (`index.html` / `styles.css` / `app.js`, no build step, no framework) talking to a small Express API in `src/server.ts` that wraps the same search modules the CLI uses — `/api/flights`, `/api/stays`, `/api/packages`, `/api/cities`. Three tabs: Flights, Stays, Packages, each a form over the corresponding endpoint with results rendered as cards (boarding-pass style for flights, value-ring cards for stays, budget-bar cards for packages).

**Not yet viewed in a browser** — this environment has no Node.js, so the UI has been built and reviewed by hand but not run or screenshotted. Sanity-check the layout and the `/api/*` responses locally before trusting it end to end.

## Usage

```bash
# One-off flight search
npm run dev -- search-flight LON BCN 2026-09-04 2026-09-07

# One-off accommodation search
npm run dev -- check-stays BCN Barcelona 2026-09-04 2026-09-07

# Combined package for a fixed destination
npm run dev -- check-packages LON 2026-09-04 2026-09-07 2 600 GBP BCN

# Combined package, "anywhere in a country" mode
npm run dev -- check-packages LON 2026-09-04 2026-09-07 2 600 GBP country:Spain

# Run the routes in watchlist.json once, log + alert on drops
npm run check:flights

# Run continuously on a schedule (default every 4 hours, override with FAREHAWK_CRON_SCHEDULE)
npm run cron
```

Edit `farehawk.config.json` for filter/weight defaults (departure-hour cutoff, personal-item carriers, review-score thresholds, value-score weights) and `watchlist.json` for the routes the cron job checks.

## What "best value" means here

Accommodation is ranked by a weighted score combining, per your original brief:

- **Price** — normalised against the other candidates in the result set (not an absolute scale), so it's relative "cheap for this search," not "cheap overall."
- **Review quality** — a Bayesian-weighted score (`src/accommodation/valueScore.ts`), not the raw star rating: a 9.6 from 15 reviews is pulled toward a neutral 7.5 prior and ends up *below* a 9.1 from 600 reviews. Listings under the configured review-count threshold (default 10) are flagged `unverified` rather than allowed to rank on a small sample.
- **Location** — distance to city centre and to the airport you're flying into, using a small built-in city registry (`src/accommodation/geo.ts`). Cities outside that registry get a neutral (never punished) location score until someone adds coordinates or it's swapped for a geocoding API.

Weights are configurable in `farehawk.config.json` under `accommodation.weights`.

## Combined trip-budget mode

`check-packages` builds every (top-5 flights × top-10 stays) combination within budget for each destination, scores each package 70% on accommodation value / 30% on leftover budget (so a pricier flight into a much better stay can beat cheapest+cheapest), and returns the top few. `country:X` mode runs this across every city in the built-in registry tagged with that country and ranks destinations by their best package.

## Known gaps — read before trusting this for real bookings

- **Airbnb is not integrated and cannot be.** Airbnb has no public search/listings API for third parties — only a closed Partner API for property managers. Any "Airbnb API" you'll find online is an unofficial scraper with real breakage and ToS risk. This app is honest about that: Airbnb inventory simply isn't in the results.
- **Coverage is Booking.com-family / Expedia-family (Hotels.com) / GDS hotel inventory** via Amadeus + optionally Hotellook — not a full multi-site sweep.
- **Review data is Amadeus-only.** Amadeus's Hotel Ratings (e-reputation) API gives an overall score + review count but no per-review recency timestamp, so the recency component of the weighted score is a no-op for Amadeus listings. Hotellook's cache endpoint returns no review data at all — those listings show `genuinenessFlag: "unknown"` rather than a guessed score.
- **The city/airport registry is small** (`src/accommodation/geo.ts`) — about 10 major European cities. Searching a city outside it still works, just without distance-based scoring.
- **Booking links are best-effort deep links**, not verified checkout URLs — Amadeus in particular doesn't expose a direct consumer booking page from this API tier; that link is a placeholder pending Amadeus's separate Booking API.
- **Flight "personal item only" detection is a heuristic**, not certain: Amadeus's plain flight-offers search often doesn't expose cabin-bag inclusion, only checked bags. Offers are classified `yes` only when checked bags = 0 *and* the carrier is on the configured personal-item-carrier allowlist (Ryanair, Wizz Air, easyJet, Vueling, Pegasus, Widerøe by default); anything else is `unknown` rather than falsely marked `yes`.
- **Flight rules used defaults**, not a spec you gave me — origin `LON`, after-18:00 departures, 10% price-drop alert threshold, GBP. Adjust in `farehawk.config.json`.
- **Never built/run** — no Node.js was available in the environment that wrote this code. Expect to fix at least minor issues (API response shape mismatches are the most likely culprit) on first real run.
