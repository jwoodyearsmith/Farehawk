import { readFileSync } from "node:fs";
import { sendTelegramAlert } from "../alerts/telegram.js";
import { loadRules } from "../config/rules.js";
import { lowestPriorFlightPrice, recordFlightPrice, searchKeyForFlight } from "../db/index.js";
import { searchFlights } from "./search.js";
import type { FlightSearchParams } from "./types.js";

interface Watchlist {
  flights: FlightSearchParams[];
}

export function loadWatchlist(path = "./watchlist.json"): Watchlist {
  return JSON.parse(readFileSync(path, "utf-8"));
}

export async function checkWatchedFlights(): Promise<void> {
  const { flights } = loadWatchlist();
  const rules = loadRules();

  for (const params of flights) {
    const result = await searchFlights(params);
    const best = result.offers[0];
    if (!best) {
      console.log(`[flights] No personal-item, after-${rules.flights.minDepartureHour}:00 offers for ${params.origin}->${params.destination} on ${params.departureDate}`);
      continue;
    }

    const key = searchKeyForFlight(params.origin, params.destination, params.departureDate, params.returnDate);
    const priorLow = lowestPriorFlightPrice(key);

    recordFlightPrice({
      origin: params.origin,
      destination: params.destination,
      departureDate: params.departureDate,
      returnDate: params.returnDate,
      carrierCode: best.carrierCode,
      price: best.price,
      currency: best.currency,
    });

    console.log(`[flights] ${params.origin}->${params.destination} ${params.departureDate}: ${best.price} ${best.currency} (${best.carrierCode}, personal-item: ${best.personalItemOnly})`);

    if (priorLow !== undefined && best.price < priorLow) {
      const dropPercent = ((priorLow - best.price) / priorLow) * 100;
      if (dropPercent >= rules.flights.priceDropAlertPercent) {
        await sendTelegramAlert(
          `✈️ *Price drop* ${params.origin} → ${params.destination}\n` +
            `${params.departureDate}${params.returnDate ? ` – ${params.returnDate}` : ""}\n` +
            `${priorLow} → *${best.price} ${best.currency}* (-${dropPercent.toFixed(0)}%)\n` +
            `Carrier: ${best.carrierName ?? best.carrierCode} | Personal item: ${best.personalItemOnly}`
        );
      }
    } else if (priorLow === undefined) {
      await sendTelegramAlert(
        `✈️ *Now tracking* ${params.origin} → ${params.destination}\n` +
          `${params.departureDate}${params.returnDate ? ` – ${params.returnDate}` : ""}\n` +
          `Current best: *${best.price} ${best.currency}* (${best.carrierName ?? best.carrierCode})`
      );
    }
  }
}
