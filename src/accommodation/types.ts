export interface AccommodationSearchParams {
  cityCode: string; // IATA city code, e.g. "BCN"
  cityName: string;
  checkInDate: string; // YYYY-MM-DD
  checkOutDate: string; // YYYY-MM-DD
  guests?: number;
  minPrice?: number;
  maxPrice?: number;
  minWeightedReviewScore?: number;
}

export type AccommodationType = "hotel" | "apartment" | "room" | "unknown";

export interface AccommodationListing {
  id: string;
  source: "amadeus" | "hotellook";
  name: string;
  type: AccommodationType;
  nightlyPrice: number;
  totalPrice: number;
  currency: string;
  reviewScore?: number; // 0-10 scale
  reviewCount?: number;
  reviewRecencyDays?: number;
  /** review score weighted by volume + recency, not raw score */
  weightedReviewScore?: number;
  genuinenessFlag: "verified" | "unverified" | "unknown";
  distanceToCentreKm?: number;
  airport: {
    code: string;
    distanceKm?: number;
    transferMinutes?: number;
    transferCostEstimate?: number;
    currency?: string;
  };
  bookingLink: string;
  valueScore?: number;
}

export interface AccommodationSearchResult {
  params: AccommodationSearchParams;
  listings: AccommodationListing[];
  sourcesQueried: string[];
  sourcesFailed: { source: string; reason: string }[];
}
