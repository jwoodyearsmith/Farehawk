import type { AccommodationListing } from "./types.js";

/**
 * Bayesian-average weighting: a listing with few reviews gets pulled toward
 * a neutral prior, so a 9.6 from 15 reviews scores below a 9.1 from 600 —
 * volume outweighs a small sample's raw average. CONFIDENCE controls how
 * many reviews it takes before the raw score dominates.
 */
const CONFIDENCE = 50;
const PRIOR_MEAN = 7.5;

export function computeWeightedReviewScore(reviewScore: number, reviewCount: number, reviewRecencyDays?: number): number {
  const bayesian =
    (reviewCount / (reviewCount + CONFIDENCE)) * reviewScore + (CONFIDENCE / (reviewCount + CONFIDENCE)) * PRIOR_MEAN;

  if (reviewRecencyDays === undefined) return bayesian;

  // Mild decay for stale review sets; floor at 0.85 so it nudges rather than dominates.
  const recencyFactor = Math.max(0.85, Math.min(1, 1 - (reviewRecencyDays - 180) / 1000));
  return bayesian * recencyFactor;
}

export function classifyGenuineness(
  reviewCount: number | undefined,
  unverifiedBelowReviewCount: number
): AccommodationListing["genuinenessFlag"] {
  if (reviewCount === undefined) return "unknown";
  return reviewCount < unverifiedBelowReviewCount ? "unverified" : "verified";
}

export interface ValueScoreWeights {
  price: number;
  reviewQuality: number;
  location: number;
}

/**
 * Normalizes each dimension to 0-1 within the candidate set, then combines
 * with the user's weights. Must be called across a full result set (not a
 * single listing) since price/location are normalized relative to the pool.
 */
export function scoreListings(listings: AccommodationListing[], weights: ValueScoreWeights): AccommodationListing[] {
  if (listings.length === 0) return listings;

  const prices = listings.map((l) => l.totalPrice);
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);

  const reviewScores = listings.map((l) => l.weightedReviewScore ?? 0);
  const minReview = Math.min(...reviewScores);
  const maxReview = Math.max(...reviewScores);

  const distances = listings.map((l) => l.distanceToCentreKm ?? Infinity).filter((d) => Number.isFinite(d));
  const minDistance = distances.length ? Math.min(...distances) : 0;
  const maxDistance = distances.length ? Math.max(...distances) : 1;

  const normalize = (value: number, min: number, max: number, invert: boolean) => {
    if (max === min) return 1;
    const norm = (value - min) / (max - min);
    return invert ? 1 - norm : norm;
  };

  for (const listing of listings) {
    const priceScore = normalize(listing.totalPrice, minPrice, maxPrice, true);
    const reviewScore = normalize(listing.weightedReviewScore ?? 0, minReview, maxReview, false);
    const locationScore = Number.isFinite(listing.distanceToCentreKm ?? Infinity)
      ? normalize(listing.distanceToCentreKm!, minDistance, maxDistance, true)
      : 0.5; // unknown distance: neutral, don't punish or reward

    listing.valueScore =
      priceScore * weights.price + reviewScore * weights.reviewQuality + locationScore * weights.location;
  }

  return listings.sort((a, b) => (b.valueScore ?? 0) - (a.valueScore ?? 0));
}
