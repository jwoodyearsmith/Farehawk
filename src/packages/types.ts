import type { FlightOffer } from "../flights/types.js";
import type { AccommodationListing } from "../accommodation/types.js";

export interface PackageSearchParams {
  origin: string;
  destinations: string[]; // one entry for a fixed destination, many for "anywhere in X"
  departureDate: string;
  returnDate: string;
  travelers: number;
  totalBudget: number;
  currency: string;
}

export interface TripPackage {
  destinationCityCode: string;
  destinationCityName: string;
  flight: FlightOffer;
  accommodation: AccommodationListing;
  flightCostTotal: number; // flight price * travelers
  accommodationCost: number;
  totalCost: number;
  budgetRemaining: number;
  packageScore: number;
}

export interface DestinationRanking {
  destinationCityCode: string;
  destinationCityName: string;
  bestPackage: TripPackage;
  allPackagesConsidered: number;
}
