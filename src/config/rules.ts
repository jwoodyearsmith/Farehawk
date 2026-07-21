import { readFileSync } from "node:fs";
import { z } from "zod";

const schema = z.object({
  flights: z.object({
    originAirport: z.string(),
    minDepartureHour: z.number().min(0).max(23),
    personalItemOnly: z.boolean(),
    currency: z.string(),
    priceDropAlertPercent: z.number().positive(),
    personalItemCarriers: z.array(z.string()),
  }),
  accommodation: z.object({
    guests: z.number().positive(),
    rooms: z.number().positive(),
    minWeightedReviewScore: z.number().min(0).max(10),
    minReviewCount: z.number().nonnegative(),
    unverifiedBelowReviewCount: z.number().nonnegative(),
    currency: z.string(),
    weights: z.object({
      price: z.number(),
      reviewQuality: z.number(),
      location: z.number(),
    }),
  }),
  packages: z.object({
    packageOptionsToShow: z.number().positive(),
  }),
});

export type FarehawkRules = z.infer<typeof schema>;

let cached: FarehawkRules | undefined;

export function loadRules(path = "./farehawk.config.json"): FarehawkRules {
  if (cached) return cached;
  const raw = JSON.parse(readFileSync(path, "utf-8"));
  cached = schema.parse(raw);
  return cached;
}
