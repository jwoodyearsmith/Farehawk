import { loadEnv } from "../../config/env.js";
import type { FlightOffer, FlightSearchParams } from "../types.js";

const SERPAPI_URL = "https://serpapi.com/search.json";

interface SerpApiFlightLeg {
  departure_airport: { id: string; time: string };
  arrival_airport: { id: string; time: string };
  airline: string;
  airline_logo?: string;
  flight_number: string;
  extensions?: string[];
}

interface SerpApiItinerary {
  flights: SerpApiFlightLeg[];
  price: number;
  extensions?: string[];
  booking_token?: string;
}

interface SerpApiResponse {
  search_parameters?: { currency?: string };
  best_flights?: SerpApiItinerary[];
  other_flights?: SerpApiItinerary[];
  error?: string;
}

const CARRIER_CODE_FROM_FLIGHT_NUMBER = /^([A-Z0-9]{2})\s?\d+/;

/**
 * SerpApi surfaces baggage as free-text strings under `extensions` (e.g.
 * "1 carry-on bag", "Checked bag for a fee") rather than a structured flag —
 * parsed defensively, "unknown" when the wording doesn't match either case.
 */
function classifyPersonalItem(extensions: string[] | undefined, carrierCode: string, personalItemCarriers: string[]): FlightOffer["personalItemOnly"] {
  const text = (extensions ?? []).join(" ").toLowerCase();
  if (text.includes("checked bag included") || text.includes("carry-on bag included")) return "no";
  if (personalItemCarriers.includes(carrierCode)) return "yes";
  return "unknown";
}

export async function searchSerpApiFlights(
  params: FlightSearchParams,
  personalItemCarriers: string[],
  currency: string
): Promise<FlightOffer[]> {
  const env = loadEnv();
  if (!env.SERPAPI_API_KEY) {
    throw new Error("SERPAPI_API_KEY is not set");
  }

  const url = new URL(SERPAPI_URL);
  url.searchParams.set("engine", "google_flights");
  url.searchParams.set("departure_id", params.origin);
  url.searchParams.set("arrival_id", params.destination);
  url.searchParams.set("outbound_date", params.departureDate);
  if (params.returnDate) {
    url.searchParams.set("return_date", params.returnDate);
    url.searchParams.set("type", "1");
  } else {
    url.searchParams.set("type", "2");
  }
  url.searchParams.set("adults", String(params.adults ?? 1));
  url.searchParams.set("currency", currency);
  url.searchParams.set("api_key", env.SERPAPI_API_KEY);

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`SerpApi request failed: ${res.status} ${await res.text()}`);
  }

  const body = (await res.json()) as SerpApiResponse;
  if (body.error) {
    throw new Error(`SerpApi error: ${body.error}`);
  }

  const responseCurrency = body.search_parameters?.currency ?? currency;
  const itineraries = [...(body.best_flights ?? []), ...(body.other_flights ?? [])];
  const offers: FlightOffer[] = [];

  for (const itinerary of itineraries) {
    const firstLeg = itinerary.flights[0];
    const lastLeg = itinerary.flights.at(-1)!;
    const carrierMatch = firstLeg.flight_number.match(CARRIER_CODE_FROM_FLIGHT_NUMBER);
    const carrierCode = carrierMatch?.[1] ?? firstLeg.flight_number.slice(0, 2);

    offers.push({
      id: `serpapi-${itinerary.booking_token ?? `${firstLeg.flight_number}-${firstLeg.departure_airport.time}`}`,
      carrierCode,
      carrierName: firstLeg.airline,
      flightNumber: firstLeg.flight_number,
      price: itinerary.price,
      currency: responseCurrency,
      departureAirport: firstLeg.departure_airport.id,
      arrivalAirport: lastLeg.arrival_airport.id,
      departureTime: firstLeg.departure_airport.time,
      arrivalTime: lastLeg.arrival_airport.time,
      stops: itinerary.flights.length - 1,
      personalItemOnly: classifyPersonalItem(itinerary.extensions ?? firstLeg.extensions, carrierCode, personalItemCarriers),
      sources: ["serpapi"],
      sourcePrices: [{ source: "serpapi", price: itinerary.price, currency: responseCurrency }],
    });
  }

  return offers;
}
