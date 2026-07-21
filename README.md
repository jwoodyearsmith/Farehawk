# Farehawk

A personal flight + accommodation deal finder. Tracks personal-item flight fares and best-value stays, alerts you on Telegram when prices drop, and can optimise a combined flight+stay package against one total trip budget.

**Status: freshly scaffolded, not yet run against live API keys.** This machine has no Node.js installed, so the code below has been reviewed by hand but not built or executed. Before relying on it, run it locally and sanity-check real responses — see "Known gaps" below for the specific things most likely to need adjustment.

## Setup

```bash
npm install
cp .env.example .env   # fill in the keys below
```

### Required: Kiwi.com Tequila API (free)
1. Sign up at https://tequila.kiwi.com and request an API key.
2. Set `KIWI_API_KEY`. This is the only flight source required — it's used for both the automated cron price-watch and interactive search.

### Optional: SerpApi (Google Flights)
1. Sign up at https://serpapi.com — free tier is 250 searches/month, no card required to start.
2. Set `SERPAPI_API_KEY`. Adds a second flight source for interactive searches (web UI / `search-flight` / `check-packages`) only — **not** the automated cron watch, deliberately, so an unattended scheduled job never runs up a metered bill on its own. See "Flight sources" below for the cost reasoning.
3. Without this, flight search still works off Kiwi alone.

### Optional but recommended: Travelpayouts / Hotellook
1. Sign up at https://www.travelpayouts.com (free affiliate account).
2. Request a Hotellook API token from their support/docs — this is a manual step, not instant self-service.
3. Set `TRAVELPAYOUTS_TOKEN` and `TRAVELPAYOUTS_MARKER` (your affiliate marker, used in booking links).
4. Without this, accommodation search still works off Amadeus's hotel inventory alone — narrower coverage but functional. (Their flight *search* product is separate and requires 50,000+ monthly active users to access, so it isn't used here at all.)

### Not used: Amadeus for Developers
Amadeus's self-service tier — what flight search and hotel search both originally ran on — was **permanently shut down on 2026-07-17**; the free signup path no longer exists. Flight search has been rebuilt on Kiwi + SerpApi instead (see below) and no longer needs Amadeus credentials at all. Accommodation search still calls `src/amadeus/hotels.ts` / `ratings.ts` for hotel inventory — those calls will now fail, but the search degrades gracefully (logs the failure, still returns Hotellook results) rather than crashing. Migrating hotel search off Amadeus is a separate piece of work, not yet done.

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
```

`npm run web` runs both the web UI and the price-watch schedule in one process (default every 4 hours, override with `FAREHAWK_CRON_SCHEDULE`) — there's no separate cron script to run.

Edit `farehawk.config.json` for filter/weight defaults (departure-hour cutoff, personal-item carriers, review-score thresholds, value-score weights) and `watchlist.json` for the routes the cron job checks.

## Flight sources

Flight search (`src/flights/search.ts`) queries Kiwi and, for interactive searches, SerpApi in parallel and merges the results — it does not just concatenate two lists:

- **Deduplication**: the same flight from two sources is one result, not two, matched on flight number + date (falling back to carrier + route + departure-minute when a source doesn't report a flight number — see `src/flights/merge.ts`).
- **Price**: when sources disagree on price for the same flight, the lower verified price is shown, with `sourcePrices` retaining every source's quote so a genuine cross-channel price difference is visible rather than silently discarded.
- **Confidence**: each offer's `sources` field lists who confirmed it — a flight seen by both Kiwi and SerpApi is more trustworthy than one only one source reported.
- **Personal-item filtering**: applied once, after merging, uniformly across both sources — a flight isn't excluded or included based on which source happened to answer first. If sources disagree on baggage classification, a definitive "no" (positive evidence of an included bag) always wins over an "unknown," so the filter never lets a bag-included fare through by accident.
- **Graceful degradation**: if a source errors or times out, the search still returns results from whichever source succeeded, and reports which one didn't respond (`sourcesFailed`) rather than failing the whole search.

**Cron vs. interactive — why SerpApi is excluded from the automated watch:** the scheduled price-watch (`src/flights/monitor.ts`, every `FAREHAWK_CRON_SCHEDULE`) runs unattended, so it only queries Kiwi (free). SerpApi is metered — its free tier is 250 searches/month, $25/mo for 1,000 beyond that — and is only called from interactive paths (web UI, `search-flight`, `check-packages`), where usage is naturally bounded by how often a person actually searches. Running SerpApi on the cron schedule too would multiply cost by `watched-routes × checks-per-day` with no one watching, which is the surprise-bill scenario worth avoiding. Pass `{ includeSerpApi: false }` to `searchFlights()` (as the cron path already does) to force Kiwi-only.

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

## Deploying (Fly.io)

This needs an always-on process (Express server + the price-watch schedule both run in `src/server.ts`) and a filesystem that survives redeploys (the SQLite price-history file). Free static hosts and platforms that spin down on idle (e.g. Render's free web tier) don't fit — Fly.io's smallest always-on VM plus a persistent Volume does, for roughly $2–5/month.

**1. Install the Fly CLI and log in**

```bash
brew install flyctl   # or see https://fly.io/docs/flyctl/install/
fly auth login
```

**2. Launch the app** (from the repo root — this reads `fly.toml` and `Dockerfile`, already included)

```bash
fly launch --no-deploy
```

Accept or rename the app name (must be globally unique), pick a region, and say **no** to Fly's offer to create a Postgres/Redis database — this app uses SQLite on a Volume instead.

**3. Create the persistent volume for the SQLite database**

```bash
fly volumes create farehawk_data --size 1 --region lhr
```

Use the same region you picked in step 2. `fly.toml` already mounts this volume at `/data` and sets `DB_PATH=/data/farehawk.db`, so the price-history database lives on the volume and survives every redeploy and restart — it is **not** wiped like the rest of the container filesystem.

**4. Set secrets** (from your local `.env` — never commit that file; `fly secrets` stores these encrypted on Fly, separate from `fly.toml`)

```bash
fly secrets set \
  AMADEUS_CLIENT_ID=xxx \
  AMADEUS_CLIENT_SECRET=xxx \
  AMADEUS_ENV=production \
  TRAVELPAYOUTS_TOKEN=xxx \
  TRAVELPAYOUTS_MARKER=xxx \
  TELEGRAM_BOT_TOKEN=xxx \
  TELEGRAM_CHAT_ID=xxx
```

Only set the ones you actually have values for (Travelpayouts and Telegram are optional — see Setup above).

**5. Deploy**

```bash
fly deploy
```

This builds the `Dockerfile` and ships it. Check `fly.toml`: `min_machines_running = 1` and `auto_stop_machines = false` keep one machine running continuously, which is what makes the `FAREHAWK_CRON_SCHEDULE` price-check schedule actually fire on time — without this, Fly could scale the machine to zero between requests and the cron would silently stop running.

**6. Confirm it's live**

```bash
fly status
fly logs
```

You should see `Farehawk web UI running at http://localhost:3000` and the `[cron] Farehawk flight watcher scheduled` line in the logs, then the app at `https://<your-app-name>.fly.dev`.

**6. Enable auto-deploy on push**

A workflow is already included at `.github/workflows/fly-deploy.yml` — it deploys on every push to `main`. It needs one one-time secret in GitHub:

```bash
fly tokens create deploy -x 999999h   # prints a token
```

Add that token as a repo secret named `FLY_API_TOKEN` (GitHub repo → Settings → Secrets and variables → Actions → New repository secret). After that, `git push` to `main` triggers a deploy automatically — no manual `fly deploy` needed for future changes.
