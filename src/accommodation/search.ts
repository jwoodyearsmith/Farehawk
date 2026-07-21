import { searchAmadeusHotels } from "../amadeus/hotels.js";
import { fetchHotelRatings } from "../amadeus/ratings.js";
import { loadEnv } from "../config/env.js";
import { loadRules } from "../config/rules.js";
import { CITY_REGISTRY, haversineKm } from "./geo.js";
import { hotellookBookingLink, searchHotellook } from "./hotellook.js";
import { classifyGenuineness, computeWeightedReviewScore, scoreListings } from "./valueScore.js";
import type { AccommodationListing, AccommodationSearchParams, AccommodationSearchResult } from "./types.js";

function nightsBetween(checkIn: string, checkOut: string): number {
  const ms = new Date(checkOut).getTime() - new Date(checkIn).getTime();
  return Math.max(1, Math.round(ms / (1000 * 60 * 60 * 24)));
}

export async function searchAccommodation(params: AccommodationSearchParams): Promise<AccommodationSearchResult> {
  const rules = loadRules();
  const env = loadEnv();
  const nights = nightsBetween(params.checkInDate, params.checkOutDate);
  const city = CITY_REGISTRY[params.cityCode];
  const sourcesQueried: string[] = [];
  const sourcesFailed: { source: string; reason: string }[] = [];
  const listings: AccommodationListing[] = [];

  try {
    sourcesQueried.push("amadeus");
    const amadeusOffers = await searchAmadeusHotels({
      cityCode: params.cityCode,
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      adults: params.guests ?? rules.accommodation.guests,
    });

    const ratings = await fetchHotelRatings(amadeusOffers.map((o) => o.hotelId));

    for (const offer of amadeusOffers) {
      const rating = ratings.get(offer.hotelId);
      const reviewScore = rating?.overallRating !== undefined ? rating.overallRating / 10 : undefined;
      const reviewCount = rating?.numberOfReviews;
      const distanceToCentreKm = city ? haversineKm(city.centre, { lat: offer.latitude, lon: offer.longitude }) : undefined;

      listings.push({
        id: offer.hotelId,
        source: "amadeus",
        name: offer.name,
        type: "hotel",
        nightlyPrice: offer.price / nights,
        totalPrice: offer.price,
        currency: offer.currency,
        reviewScore,
        reviewCount,
        weightedReviewScore: reviewScore !== undefined && reviewCount !== undefined ? computeWeightedReviewScore(reviewScore, reviewCount) : undefined,
        genuinenessFlag: classifyGenuineness(reviewCount, rules.accommodation.unverifiedBelowReviewCount),
        distanceToCentreKm,
        airport: city
          ? {
              code: city.airport.code,
              distanceKm: haversineKm(city.airport, { lat: offer.latitude, lon: offer.longitude }),
              transferMinutes: city.airport.transferMinutes,
              transferCostEstimate: city.airport.transferCostEstimate,
              currency: city.airport.currency,
            }
          : { code: "unknown" },
        bookingLink: `https://www.amadeus.com/hotels/${offer.hotelId}`, // placeholder deep link; real booking flow needs Amadeus Booking API
      });
    }
  } catch (err) {
    sourcesFailed.push({ source: "amadeus", reason: (err as Error).message });
  }

  try {
    sourcesQueried.push("hotellook");
    const hotellookOffers = await searchHotellook({
      cityName: params.cityName,
      checkInDate: params.checkInDate,
      checkOutDate: params.checkOutDate,
      currency: rules.accommodation.currency,
    });

    for (const offer of hotellookOffers) {
      const distanceToCentreKm = city ? haversineKm(city.centre, { lat: offer.latitude, lon: offer.longitude }) : undefined;
      listings.push({
        id: String(offer.hotelId),
        source: "hotellook",
        name: offer.name,
        type: "hotel",
        nightlyPrice: offer.nightlyPrice,
        totalPrice: offer.nightlyPrice * nights,
        currency: rules.accommodation.currency,
        // Hotellook's cache endpoint does not return review score/count — flagged unknown rather than guessed.
        genuinenessFlag: "unknown",
        distanceToCentreKm,
        airport: city
          ? {
              code: city.airport.code,
              distanceKm: haversineKm(city.airport, { lat: offer.latitude, lon: offer.longitude }),
              transferMinutes: city.airport.transferMinutes,
              transferCostEstimate: city.airport.transferCostEstimate,
              currency: city.airport.currency,
            }
          : { code: "unknown" },
        bookingLink: hotellookBookingLink(offer.hotelId, params.checkInDate, params.checkOutDate, env.TRAVELPAYOUTS_MARKER),
      });
    }
  } catch (err) {
    sourcesFailed.push({ source: "hotellook", reason: (err as Error).message });
  }

  let filtered = listings.filter((l) => {
    if (params.minPrice !== undefined && l.totalPrice < params.minPrice) return false;
    if (params.maxPrice !== undefined && l.totalPrice > params.maxPrice) return false;
    const minScore = params.minWeightedReviewScore ?? rules.accommodation.minWeightedReviewScore;
    if (l.weightedReviewScore !== undefined && l.weightedReviewScore < minScore) return false;
    return true;
  });

  filtered = scoreListings(filtered, rules.accommodation.weights);

  return { params, listings: filtered, sourcesQueried, sourcesFailed };
}
