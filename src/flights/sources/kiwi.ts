import { loadEnv } from "../../config/env.js";
import type { FlightOffer, FlightSearchParams } from "../types.js";

const KIWI_SEARCH_URL = "https://api.tequila.kiwi.com/v2/search";

interface KiwiRoute {
  airline: string;
  flight_no: number;
  flyFrom: string;
  flyTo: string;
  local_departure: string;
  local_arrival: string;
}

interface KiwiBagLimit {
  hand_weight?: number;
  hold_weight?: number;
}

interface KiwiItinerary {
  id: string;
  price: number;
  route: KiwiRoute[];
  baglimit?: KiwiBagLimit;
  deep_link?: string;
}

interface KiwiSearchResponse {
  currency: string;
  data: KiwiItinerary[];
}

function toKiwiDate(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

/**
 * Kiwi exposes a hold_weight bag limit as informational routing data, not a
 * per-fare guarantee — same honesty rule as the rest of this app: only
 * classify "no" when we have positive evidence of an included bag, "yes"
 * only via the carrier allowlist, otherwise "unknown".
 */
function classifyPersonalItem(baglimit: KiwiBagLimit | undefined, carrierCode: string, personalItemCarriers: string[]): FlightOffer["personalItemOnly"] {
  if (baglimit?.hold_weight && baglimit.hold_weight > 0) return "no";
  if (personalItemCarriers.includes(carrierCode)) return "yes";
  return "unknown";
}

export async function searchKiwiFlights(
  params: FlightSearchParams,
  personalItemCarriers: string[],
  currency: string
): Promise<FlightOffer[]> {
  const env = loadEnv();
  const url = new URL(KIWI_SEARCH_URL);
  url.searchParams.set("fly_from", params.origin);
  url.searchParams.set("fly_to", params.destination);
  url.searchParams.set("date_from", toKiwiDate(params.departureDate));
  url.searchParams.set("date_to", toKiwiDate(params.departureDate));
  if (params.returnDate) {
    url.searchParams.set("return_from", toKiwiDate(params.returnDate));
    url.searchParams.set("return_to", toKiwiDate(params.returnDate));
  }
  url.searchParams.set("adults", String(params.adults ?? 1));
  url.searchParams.set("curr", currency);
  url.searchParams.set("limit", "50");

  const res = await fetch(url, { headers: { apikey: env.KIWI_API_KEY } });
  if (!res.ok) {
    throw new Error(`Kiwi request failed: ${res.status} ${await res.text()}`);
  }

  const body = (await res.json()) as KiwiSearchResponse;
  const offers: FlightOffer[] = [];

  for (const itinerary of body.data ?? []) {
    const outbound = itinerary.route.filter((r) => r.flyFrom === params.origin || itinerary.route.indexOf(r) === 0);
    const firstLeg = itinerary.route[0];
    const lastOutboundLeg = itinerary.route.find((r) => r.flyTo === params.destination) ?? itinerary.route[0];
    const carrierCode = firstLeg.airline;

    offers.push({
      id: `kiwi-${itinerary.id}`,
      carrierCode,
      flightNumber: `${carrierCode}${firstLeg.flight_no}`,
      price: itinerary.price,
      currency: body.currency,
      departureAirport: firstLeg.flyFrom,
      arrivalAirport: lastOutboundLeg.flyTo,
      departureTime: firstLeg.local_departure,
      arrivalTime: lastOutboundLeg.local_arrival,
      stops: Math.max(0, outbound.length - 1),
      personalItemOnly: classifyPersonalItem(itinerary.baglimit, carrierCode, personalItemCarriers),
      bookingLink: itinerary.deep_link,
      sources: ["kiwi"],
      sourcePrices: [{ source: "kiwi", price: itinerary.price, currency: body.currency }],
    });
  }

  return offers;
}
