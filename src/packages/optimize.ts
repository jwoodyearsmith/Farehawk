import { searchAccommodation } from "../accommodation/search.js";
import { CITY_REGISTRY } from "../accommodation/geo.js";
import { loadRules } from "../config/rules.js";
import { searchFlights } from "../flights/search.js";
import type { DestinationRanking, PackageSearchParams, TripPackage } from "./types.js";

const FLIGHT_CANDIDATES = 5;
const STAY_CANDIDATES = 10;

/**
 * Builds every viable (flight x accommodation) pairing within budget for one
 * destination, scores each, and returns them best-first. Score favors
 * accommodation value over raw leftover cash — per the brief, a pricier
 * flight into a city with a much better/cheaper stay can beat cheapest+cheapest.
 */
async function packagesForDestination(
  params: PackageSearchParams,
  destinationCityCode: string
): Promise<TripPackage[]> {
  const city = CITY_REGISTRY[destinationCityCode];
  const destinationCityName = city?.cityName ?? destinationCityCode;

  const [flightResult, accommodationResult] = await Promise.all([
    searchFlights({
      origin: params.origin,
      destination: destinationCityCode,
      departureDate: params.departureDate,
      returnDate: params.returnDate,
      adults: params.travelers,
    }),
    searchAccommodation({
      cityCode: destinationCityCode,
      cityName: destinationCityName,
      checkInDate: params.departureDate,
      checkOutDate: params.returnDate,
      guests: params.travelers,
    }),
  ]);

  const flights = flightResult.offers.slice(0, FLIGHT_CANDIDATES);
  const stays = accommodationResult.listings.slice(0, STAY_CANDIDATES);

  const packages: TripPackage[] = [];
  for (const flight of flights) {
    const flightCostTotal = flight.price * params.travelers;
    for (const accommodation of stays) {
      const totalCost = flightCostTotal + accommodation.totalPrice;
      if (totalCost > params.totalBudget) continue;

      const budgetRemaining = params.totalBudget - totalCost;
      const leftoverRatio = budgetRemaining / params.totalBudget;
      const accomValue = accommodation.valueScore ?? 0;

      // 70% accommodation value, 30% budget headroom — avoids defaulting to cheapest+cheapest.
      const packageScore = accomValue * 0.7 + leftoverRatio * 0.3;

      packages.push({
        destinationCityCode,
        destinationCityName,
        flight,
        accommodation,
        flightCostTotal,
        accommodationCost: accommodation.totalPrice,
        totalCost,
        budgetRemaining,
        packageScore,
      });
    }
  }

  return packages.sort((a, b) => b.packageScore - a.packageScore);
}

export async function findBestPackages(params: PackageSearchParams): Promise<TripPackage[]> {
  const rules = loadRules();
  const packages = await packagesForDestination(params, params.destinations[0]);
  return packages.slice(0, rules.packages.packageOptionsToShow);
}

/** "Anywhere in X" mode: rank destinations by their best achievable package within budget. */
export async function rankDestinations(params: PackageSearchParams): Promise<DestinationRanking[]> {
  const rules = loadRules();
  const rankings: DestinationRanking[] = [];

  for (const destination of params.destinations) {
    const packages = await packagesForDestination(params, destination);
    if (packages.length === 0) continue;
    rankings.push({
      destinationCityCode: destination,
      destinationCityName: packages[0].destinationCityName,
      bestPackage: packages[0],
      allPackagesConsidered: packages.length,
    });
  }

  return rankings.sort((a, b) => b.bestPackage.packageScore - a.bestPackage.packageScore).slice(0, rules.packages.packageOptionsToShow);
}
