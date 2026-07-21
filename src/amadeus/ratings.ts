import { amadeusGet } from "./client.js";

interface SentimentsResponse {
  data: Array<{ hotelId: string; overallRating?: number; numberOfReviews?: number; numberOfRatings?: number }>;
}

export interface HotelRating {
  hotelId: string;
  /** Amadeus returns 0-100; callers should divide by 10 to match the app's 0-10 scale. */
  overallRating?: number;
  numberOfReviews?: number;
}

/** Amadeus Hotel Ratings (e-reputation) API. No review-recency timestamp is exposed. */
export async function fetchHotelRatings(hotelIds: string[]): Promise<Map<string, HotelRating>> {
  const map = new Map<string, HotelRating>();
  if (hotelIds.length === 0) return map;

  // API caps hotelIds per call; chunk defensively.
  for (let i = 0; i < hotelIds.length; i += 3) {
    const chunk = hotelIds.slice(i, i + 3);
    try {
      const res = await amadeusGet<SentimentsResponse>("/v2/e-reputation/hotel-sentiments", {
        hotelIds: chunk.join(","),
      });
      for (const entry of res.data ?? []) {
        map.set(entry.hotelId, entry);
      }
    } catch (err) {
      console.warn(`[amadeus] hotel-sentiments lookup failed for ${chunk.join(",")}: ${(err as Error).message}`);
    }
  }
  return map;
}
