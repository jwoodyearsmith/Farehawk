import { amadeusGet } from "../amadeus/client.js";
import { loadRules } from "../config/rules.js";
import type { FlightOffer, FlightSearchParams, FlightSearchResult } from "./types.js";

interface AmadeusFlightOffersResponse {
  data: Array<{
    id: string;
    price: { total: string; currency: string };
    itineraries: Array<{
      segments: Array<{
        departure: { iataCode: string; at: string };
        arrival: { iataCode: string; at: string };
        carrierCode: string;
      }>;
    }>;
    travelerPricings: Array<{
      fareDetailsBySegment: Array<{
        includedCheckedBags?: { quantity?: number };
        includedCabinBags?: { quantity?: number };
      }>;
    }>;
  }>;
  dictionaries?: { carriers?: Record<string, string> };
}

function departureHour(iso: string): number {
  return new Date(iso).getHours();
}

/**
 * Amadeus's plain flight-offers search doesn't reliably expose cabin-bag
 * inclusion (only checked bags, and only sometimes). We classify "personal
 * item only" from checked-bag count plus a known-carrier allowlist rather
 * than pretending we always know for certain.
 */
function classifyPersonalItem(
  offer: AmadeusFlightOffersResponse["data"][number],
  carrierCode: string,
  personalItemCarriers: string[]
): FlightOffer["personalItemOnly"] {
  const fareDetails = offer.travelerPricings[0]?.fareDetailsBySegment ?? [];
  const checkedBags = fareDetails.reduce((sum, f) => sum + (f.includedCheckedBags?.quantity ?? 0), 0);
  const cabinBags = fareDetails.reduce((sum, f) => sum + (f.includedCabinBags?.quantity ?? 0), 0);

  if (cabinBags > 0 || checkedBags > 0) return "no";
  if (checkedBags === 0 && personalItemCarriers.includes(carrierCode)) return "yes";
  return "unknown";
}

export async function searchFlights(params: FlightSearchParams): Promise<FlightSearchResult> {
  const rules = loadRules();

  const response = await amadeusGet<AmadeusFlightOffersResponse>("/v2/shopping/flight-offers", {
    originLocationCode: params.origin,
    destinationLocationCode: params.destination,
    departureDate: params.departureDate,
    returnDate: params.returnDate,
    adults: params.adults ?? 1,
    currencyCode: rules.flights.currency,
    max: 50,
  });

  let excludedByBaggageFilter = 0;
  let excludedByDepartureTimeFilter = 0;
  const offers: FlightOffer[] = [];

  for (const raw of response.data ?? []) {
    const firstItinerary = raw.itineraries[0];
    const firstSegment = firstItinerary.segments[0];
    const lastSegment = firstItinerary.segments.at(-1)!;
    const carrierCode = firstSegment.carrierCode;

    if (rules.flights.minDepartureHour > 0 && departureHour(firstSegment.departure.at) < rules.flights.minDepartureHour) {
      excludedByDepartureTimeFilter++;
      continue;
    }

    const personalItemOnly = classifyPersonalItem(raw, carrierCode, rules.flights.personalItemCarriers);
    if (rules.flights.personalItemOnly && personalItemOnly === "no") {
      excludedByBaggageFilter++;
      continue;
    }

    offers.push({
      id: raw.id,
      carrierCode,
      carrierName: response.dictionaries?.carriers?.[carrierCode],
      price: Number(raw.price.total),
      currency: raw.price.currency,
      departureAirport: firstSegment.departure.iataCode,
      arrivalAirport: lastSegment.arrival.iataCode,
      departureTime: firstSegment.departure.at,
      arrivalTime: lastSegment.arrival.at,
      stops: firstItinerary.segments.length - 1,
      personalItemOnly,
    });
  }

  offers.sort((a, b) => a.price - b.price);

  return { params, offers, excludedByBaggageFilter, excludedByDepartureTimeFilter };
}
