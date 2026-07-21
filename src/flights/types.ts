export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
  returnDate?: string;
  adults?: number;
}

export type FlightSource = "kiwi" | "serpapi";

/** One source's quote for an offer that another source may also have reported. */
export interface FlightSourcePrice {
  source: FlightSource;
  price: number;
  currency: string;
}

export interface FlightOffer {
  id: string;
  carrierCode: string;
  carrierName?: string;
  flightNumber?: string;
  price: number;
  currency: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string; // ISO
  arrivalTime: string; // ISO
  stops: number;
  /**
   * Whether this fare includes only a personal item (no cabin/checked bag).
   * "unknown" when a source doesn't expose baggage granularity for the fare
   * — surfaced rather than guessed.
   */
  personalItemOnly: "yes" | "no" | "unknown";
  bookingLink?: string;
  /** Which source(s) reported this same flight; more sources = more confidence. */
  sources: FlightSource[];
  /** Every source's price for this flight, so a price disagreement is visible, not silently dropped. */
  sourcePrices: FlightSourcePrice[];
}

export interface FlightSearchResult {
  params: FlightSearchParams;
  offers: FlightOffer[];
  excludedByBaggageFilter: number;
  excludedByDepartureTimeFilter: number;
  sourcesQueried: FlightSource[];
  sourcesFailed: { source: FlightSource; reason: string }[];
}
