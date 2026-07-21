import { loadEnv } from "../config/env.js";

interface HotellookCacheEntry {
  hotelId: number;
  hotelName: string;
  stars?: number;
  priceFrom: number;
  priceAvg: number;
  location: { geo: { lat: number; lon: number }; country?: string };
}

export interface HotellookOffer {
  hotelId: number;
  name: string;
  stars?: number;
  nightlyPrice: number;
  latitude: number;
  longitude: number;
}

/**
 * Travelpayouts/Hotellook cache API — free, but access is a manually issued
 * token tied to a Travelpayouts affiliate account. Aggregates Booking.com,
 * Agoda, Expedia, Hotels.com — NOT Airbnb (no such source exists publicly,
 * see project README).
 */
export async function searchHotellook(params: {
  cityName: string;
  checkInDate: string;
  checkOutDate: string;
  currency: string;
}): Promise<HotellookOffer[]> {
  const env = loadEnv();
  if (!env.TRAVELPAYOUTS_TOKEN) {
    console.warn("[hotellook] TRAVELPAYOUTS_TOKEN not set — skipping Hotellook source.");
    return [];
  }

  const url = new URL("https://engine.hotellook.com/api/v2/cache.json");
  url.searchParams.set("location", params.cityName);
  url.searchParams.set("checkIn", params.checkInDate);
  url.searchParams.set("checkOut", params.checkOutDate);
  url.searchParams.set("currency", params.currency);
  url.searchParams.set("token", env.TRAVELPAYOUTS_TOKEN);
  url.searchParams.set("limit", "50");

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Hotellook request failed: ${res.status} ${await res.text()}`);
  }

  const data = (await res.json()) as HotellookCacheEntry[];
  return data.map((entry) => ({
    hotelId: entry.hotelId,
    name: entry.hotelName,
    stars: entry.stars,
    nightlyPrice: entry.priceAvg ?? entry.priceFrom,
    latitude: entry.location.geo.lat,
    longitude: entry.location.geo.lon,
  }));
}

export function hotellookBookingLink(hotelId: number, checkIn: string, checkOut: string, marker: string | undefined): string {
  const url = new URL(`https://search.hotellook.com/hotels/${hotelId}`);
  url.searchParams.set("checkIn", checkIn);
  url.searchParams.set("checkOut", checkOut);
  if (marker) url.searchParams.set("marker", marker);
  return url.toString();
}
