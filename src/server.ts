import express from "express";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { searchAccommodation } from "./accommodation/search.js";
import { getCitiesInCountry, CITY_REGISTRY } from "./accommodation/geo.js";
import { searchFlights } from "./flights/search.js";
import { findBestPackages, rankDestinations } from "./packages/optimize.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const app = express();
const PORT = process.env.PORT ?? 3000;

app.use(express.static(join(__dirname, "..", "public")));
app.use(express.json());

function asString(v: unknown): string | undefined {
  return typeof v === "string" && v.length > 0 ? v : undefined;
}

app.get("/api/cities", (_req, res) => {
  res.json(Object.values(CITY_REGISTRY).map((c) => ({ code: c.cityCode, name: c.cityName, country: c.country })));
});

app.get("/api/flights", async (req, res) => {
  try {
    const origin = asString(req.query.origin);
    const destination = asString(req.query.destination);
    const departureDate = asString(req.query.departureDate);
    const returnDate = asString(req.query.returnDate);
    if (!origin || !destination || !departureDate) {
      return res.status(400).json({ error: "origin, destination and departureDate are required" });
    }
    const result = await searchFlights({ origin, destination, departureDate, returnDate });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.get("/api/stays", async (req, res) => {
  try {
    const cityCode = asString(req.query.cityCode);
    const cityName = asString(req.query.cityName) ?? cityCode;
    const checkInDate = asString(req.query.checkIn);
    const checkOutDate = asString(req.query.checkOut);
    if (!cityCode || !checkInDate || !checkOutDate) {
      return res.status(400).json({ error: "cityCode, checkIn and checkOut are required" });
    }
    const result = await searchAccommodation({ cityCode, cityName: cityName!, checkInDate, checkOutDate });
    res.json(result);
  } catch (err) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.get("/api/packages", async (req, res) => {
  try {
    const origin = asString(req.query.origin);
    const departureDate = asString(req.query.departureDate);
    const returnDate = asString(req.query.returnDate);
    const travelers = Number(req.query.travelers ?? 2);
    const totalBudget = Number(req.query.budget);
    const currency = asString(req.query.currency) ?? "GBP";
    const destination = asString(req.query.destination);
    const country = asString(req.query.country);

    if (!origin || !departureDate || !returnDate || !totalBudget) {
      return res.status(400).json({ error: "origin, departureDate, returnDate and budget are required" });
    }

    if (country) {
      const destinations = getCitiesInCountry(country);
      if (destinations.length === 0) {
        return res.status(404).json({ error: `No registered cities for country "${country}"` });
      }
      const rankings = await rankDestinations({ origin, destinations, departureDate, returnDate, travelers, totalBudget, currency });
      return res.json({ mode: "anywhere", rankings });
    }

    if (!destination) {
      return res.status(400).json({ error: "Provide either destination or country" });
    }
    const packages = await findBestPackages({ origin, destinations: [destination], departureDate, returnDate, travelers, totalBudget, currency });
    res.json({ mode: "fixed", packages });
  } catch (err) {
    res.status(502).json({ error: (err as Error).message });
  }
});

app.listen(PORT, () => {
  console.log(`Farehawk web UI running at http://localhost:${PORT}`);
});
