import type { FlightOffer } from "./types.js";

/**
 * Identity for "is this the same flight". Prefer carrier+flight number (exact
 * flight), fall back to carrier+route+departure-minute when a source doesn't
 * report a flight number — rounded to the minute since sources occasionally
 * differ by seconds on the same scheduled departure.
 */
function identityKey(offer: FlightOffer): string {
  const departureMinute = offer.departureTime.slice(0, 16); // YYYY-MM-DDTHH:MM
  if (offer.flightNumber) {
    return `${offer.flightNumber}|${offer.departureTime.slice(0, 10)}`;
  }
  return `${offer.carrierCode}|${offer.departureAirport}|${offer.arrivalAirport}|${departureMinute}`;
}

/**
 * Merges offers from multiple sources into one deduplicated list. Same
 * flight seen by two sources becomes one entry: lowest verified price wins,
 * every source's quote is kept in `sourcePrices`, and `sources` records who
 * confirmed it (more sources = more confidence, surfaced to the caller).
 */
export function mergeFlightOffers(offersBySource: FlightOffer[][]): FlightOffer[] {
  const merged = new Map<string, FlightOffer>();

  for (const offers of offersBySource) {
    for (const offer of offers) {
      const key = identityKey(offer);
      const existing = merged.get(key);
      if (!existing) {
        merged.set(key, offer);
        continue;
      }

      const sources = [...new Set([...existing.sources, ...offer.sources])];
      const sourcePrices = [...existing.sourcePrices, ...offer.sourcePrices];
      const cheaper = offer.price < existing.price ? offer : existing;
      // "no" (a source has positive evidence of an included bag) always wins over
      // "yes"/"unknown" from another source, so the baggage filter never misses an
      // included bag just because the cheaper quote's source was ambiguous.
      const classificationPrecedence: Record<FlightOffer["personalItemOnly"], number> = { no: 0, yes: 1, unknown: 2 };
      const personalItemOnly =
        classificationPrecedence[existing.personalItemOnly] <= classificationPrecedence[offer.personalItemOnly]
          ? existing.personalItemOnly
          : offer.personalItemOnly;

      merged.set(key, {
        ...cheaper,
        personalItemOnly,
        sources,
        sourcePrices,
      });
    }
  }

  return [...merged.values()].sort((a, b) => a.price - b.price);
}
