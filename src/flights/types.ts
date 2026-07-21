export interface FlightSearchParams {
  origin: string;
  destination: string;
  departureDate: string; // YYYY-MM-DD
  returnDate?: string;
  adults?: number;
}

export interface FlightOffer {
  id: string;
  carrierCode: string;
  carrierName?: string;
  price: number;
  currency: string;
  departureAirport: string;
  arrivalAirport: string;
  departureTime: string; // ISO
  arrivalTime: string; // ISO
  stops: number;
  /**
   * Whether this fare includes only a personal item (no cabin/checked bag).
   * "unknown" when Amadeus doesn't expose baggage granularity for the fare
   * (common in the sandbox/test environment) — surfaced rather than guessed.
   */
  personalItemOnly: "yes" | "no" | "unknown";
  bookingLink?: string;
}

export interface FlightSearchResult {
  params: FlightSearchParams;
  offers: FlightOffer[];
  excludedByBaggageFilter: number;
  excludedByDepartureTimeFilter: number;
}
