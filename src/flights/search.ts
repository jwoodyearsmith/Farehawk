import { loadRules } from "../config/rules.js";
import { mergeFlightOffers } from "./merge.js";
import { searchKiwiFlights } from "./sources/kiwi.js";
import { searchSerpApiFlights } from "./sources/serpapi.js";
import type { FlightOffer, FlightSearchParams, FlightSearchResult, FlightSource } from "./types.js";

function departureHour(iso: string): number {
  return new Date(iso).getHours();
}

export interface SearchFlightsOptions {
  /**
   * Whether to also query SerpApi. Defaults to true for interactive callers.
   * The automated cron watch (flights/monitor.ts) passes false so an
   * unattended, scheduled job never runs up a metered API bill on its own —
   * SerpApi is reserved for on-demand searches a person actually triggered.
   */
  includeSerpApi?: boolean;
}

export async function searchFlights(params: FlightSearchParams, options: SearchFlightsOptions = {}): Promise<FlightSearchResult> {
  const rules = loadRules();
  const includeSerpApi = options.includeSerpApi ?? true;

  const sourcesQueried: FlightSource[] = ["kiwi"];
  if (includeSerpApi) sourcesQueried.push("serpapi");

  const jobs: Promise<{ source: FlightSource; offers: FlightOffer[] }>[] = [
    searchKiwiFlights(params, rules.flights.personalItemCarriers, rules.flights.currency).then((offers) => ({ source: "kiwi" as const, offers })),
  ];
  if (includeSerpApi) {
    jobs.push(searchSerpApiFlights(params, rules.flights.personalItemCarriers, rules.flights.currency).then((offers) => ({ source: "serpapi" as const, offers })));
  }

  const settled = await Promise.allSettled(jobs);

  const offersBySource: FlightOffer[][] = [];
  const sourcesFailed: FlightSearchResult["sourcesFailed"] = [];

  settled.forEach((result, i) => {
    const source = sourcesQueried[i];
    if (result.status === "fulfilled") {
      offersBySource.push(result.value.offers);
    } else {
      sourcesFailed.push({ source, reason: (result.reason as Error).message });
    }
  });

  const merged = mergeFlightOffers(offersBySource);

  let excludedByBaggageFilter = 0;
  let excludedByDepartureTimeFilter = 0;
  const offers: FlightOffer[] = [];

  for (const offer of merged) {
    if (rules.flights.minDepartureHour > 0 && departureHour(offer.departureTime) < rules.flights.minDepartureHour) {
      excludedByDepartureTimeFilter++;
      continue;
    }
    if (rules.flights.personalItemOnly && offer.personalItemOnly === "no") {
      excludedByBaggageFilter++;
      continue;
    }
    offers.push(offer);
  }

  return {
    params,
    offers,
    excludedByBaggageFilter,
    excludedByDepartureTimeFilter,
    sourcesQueried,
    sourcesFailed,
  };
}

export interface FlightAnywhereParams {
  origin: string;
  departureDate: string;
  returnDate?: string;
  adults?: number;
}

export interface FlightAnywhereResult {
  origin: string;
  destinationsSearched: string[];
  /** All offers across every destination, cheapest first — your configured filters (personal-item, departure hour) already applied per destination. */
  offers: FlightOffer[];
  sourcesFailed: { destination: string; source: FlightSource; reason: string }[];
}

const OFFERS_PER_DESTINATION = 3;

/**
 * "Anywhere" mode: searches every candidate destination one at a time (not
 * in parallel — same reasoning as packages/optimize.ts's rankDestinations,
 * to stay gentle on rate-limited/metered flight sources) and returns the
 * combined offers sorted cheapest to most expensive.
 *
 * Kiwi's Tequila API does have a native "fly_to=anywhere" Nomad-style search
 * that would do this server-side in one call, but sources/kiwi.ts's
 * searchKiwiFlights() targets the plain /v2/search endpoint with a specific
 * destination and applies this app's own itinerary parsing (baggage
 * classification, route reconstruction) to that shape — swapping in Nomad's
 * different response format isn't a safe drop-in without verifying it
 * against real API responses first. SerpApi (Google Flights) has no
 * anywhere-search mode at all. So both sources are looped over a curated
 * destination list (CITY_REGISTRY) instead; each per-destination call reuses
 * the exact same parsing and preference filtering as a normal search, which
 * is the safer trade for now at the cost of N calls instead of one.
 */
export async function searchFlightsAnywhere(
  params: FlightAnywhereParams,
  destinations: string[],
  options: SearchFlightsOptions = {}
): Promise<FlightAnywhereResult> {
  const candidates = [...new Set(destinations)].filter((d) => d !== params.origin);
  const offers: FlightOffer[] = [];
  const sourcesFailed: FlightAnywhereResult["sourcesFailed"] = [];

  for (const destination of candidates) {
    const result = await searchFlights(
      { origin: params.origin, destination, departureDate: params.departureDate, returnDate: params.returnDate, adults: params.adults },
      options
    );
    offers.push(...result.offers.slice(0, OFFERS_PER_DESTINATION));
    for (const failure of result.sourcesFailed) sourcesFailed.push({ destination, ...failure });
  }

  offers.sort((a, b) => a.price - b.price);

  return { origin: params.origin, destinationsSearched: candidates, offers, sourcesFailed };
}
