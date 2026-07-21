import { searchAccommodation } from "./accommodation/search.js";
import { getCitiesInCountry } from "./accommodation/geo.js";
import { checkWatchedFlights } from "./flights/monitor.js";
import { searchFlights } from "./flights/search.js";
import { findBestPackages, rankDestinations } from "./packages/optimize.js";

function printFlights(result: Awaited<ReturnType<typeof searchFlights>>) {
  console.log(`\n${result.offers.length} offer(s) from [${result.sourcesQueried.join(", ")}] (excluded: ${result.excludedByBaggageFilter} by baggage filter, ${result.excludedByDepartureTimeFilter} by departure-time filter)`);
  if (result.sourcesFailed.length) {
    console.log(`Failed sources: ${result.sourcesFailed.map((f) => `${f.source} (${f.reason})`).join("; ")}`);
  }
  console.log();
  for (const o of result.offers) {
    console.log(
      `${o.price} ${o.currency}  ${o.carrierName ?? o.carrierCode}  ${o.departureAirport}->${o.arrivalAirport}  dep ${o.departureTime}  stops:${o.stops}  ` +
        `personal-item:${o.personalItemOnly}  confirmed by:[${o.sources.join(", ")}]`
    );
  }
}

function printAccommodation(result: Awaited<ReturnType<typeof searchAccommodation>>) {
  console.log(`\n${result.listings.length} listing(s) from [${result.sourcesQueried.join(", ")}]`);
  if (result.sourcesFailed.length) {
    console.log(`Failed sources: ${result.sourcesFailed.map((f) => `${f.source} (${f.reason})`).join("; ")}`);
  }
  for (const l of result.listings) {
    console.log(
      `[${(l.valueScore ?? 0).toFixed(2)}] ${l.name} (${l.source}) — ${l.totalPrice.toFixed(0)} ${l.currency} total, ` +
        `review ${l.reviewScore?.toFixed(1) ?? "n/a"} (${l.reviewCount ?? "n/a"} reviews, weighted ${l.weightedReviewScore?.toFixed(2) ?? "n/a"}, ${l.genuinenessFlag}), ` +
        `${l.distanceToCentreKm?.toFixed(1) ?? "?"}km to centre, ${l.airport.transferMinutes ?? "?"}min from ${l.airport.code} — ${l.bookingLink}`
    );
  }
}

async function main() {
  const [, , command, ...args] = process.argv;

  switch (command) {
    case "check-flights": {
      await checkWatchedFlights();
      break;
    }
    case "search-flight": {
      const [origin, destination, departureDate, returnDate] = args;
      const result = await searchFlights({ origin, destination, departureDate, returnDate });
      printFlights(result);
      break;
    }
    case "check-stays": {
      const [cityCode, cityName, checkIn, checkOut] = args;
      const result = await searchAccommodation({ cityCode, cityName, checkInDate: checkIn, checkOutDate: checkOut });
      printAccommodation(result);
      break;
    }
    case "check-packages": {
      // check-packages <origin> <departureDate> <returnDate> <travelers> <budget> <currency> <destination|country:Spain>
      const [origin, departureDate, returnDate, travelersStr, budgetStr, currency, destinationArg] = args;
      const travelers = Number(travelersStr);
      const totalBudget = Number(budgetStr);

      if (destinationArg.startsWith("country:")) {
        const country = destinationArg.slice("country:".length);
        const destinations = getCitiesInCountry(country);
        const rankings = await rankDestinations({ origin, destinations, departureDate, returnDate, travelers, totalBudget, currency });
        console.log(`\nTop destinations in ${country} within ${totalBudget} ${currency}:\n`);
        for (const r of rankings) {
          console.log(
            `${r.destinationCityName}: flight ${r.bestPackage.flightCostTotal.toFixed(0)} + stay ${r.bestPackage.accommodationCost.toFixed(0)} = ${r.bestPackage.totalCost.toFixed(0)} ${currency}, ` +
              `${r.bestPackage.budgetRemaining.toFixed(0)} left, score ${r.bestPackage.packageScore.toFixed(2)} (from ${r.allPackagesConsidered} combos) — ${r.bestPackage.accommodation.name}`
          );
        }
      } else {
        const packages = await findBestPackages({ origin, destinations: [destinationArg], departureDate, returnDate, travelers, totalBudget, currency });
        console.log(`\nTop ${packages.length} package(s) to ${destinationArg} within ${totalBudget} ${currency}:\n`);
        for (const p of packages) {
          console.log(
            `flight ${p.flightCostTotal.toFixed(0)} (${p.flight.carrierName ?? p.flight.carrierCode}) + stay ${p.accommodationCost.toFixed(0)} (${p.accommodation.name}) ` +
              `= ${p.totalCost.toFixed(0)} ${currency}, ${p.budgetRemaining.toFixed(0)} left, score ${p.packageScore.toFixed(2)}`
          );
        }
      }
      break;
    }
    default:
      console.log(
        "Usage:\n" +
          "  tsx src/cli.ts check-flights\n" +
          "  tsx src/cli.ts search-flight <origin> <destination> <departureDate> [returnDate]\n" +
          "  tsx src/cli.ts check-stays <cityCode> <cityName> <checkIn> <checkOut>\n" +
          "  tsx src/cli.ts check-packages <origin> <departureDate> <returnDate> <travelers> <budget> <currency> <destination|country:Spain>"
      );
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
