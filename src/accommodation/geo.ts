export interface CityGeo {
  cityCode: string;
  cityName: string;
  country: string;
  centre: { lat: number; lon: number };
  airport: { code: string; lat: number; lon: number; transferMinutes: number; transferCostEstimate: number; currency: string };
}

/**
 * Minimal city-centre + airport-transfer reference for common European
 * short-haul destinations. Not exhaustive — cities outside this list get
 * "unknown" distance (scored neutrally, never punished) until someone adds
 * an entry or this is swapped for a geocoding API.
 */
export const CITY_REGISTRY: Record<string, CityGeo> = {
  BCN: {
    cityCode: "BCN",
    country: "Spain",
    cityName: "Barcelona",
    centre: { lat: 41.3874, lon: 2.1686 },
    airport: { code: "BCN", lat: 41.2971, lon: 2.0785, transferMinutes: 35, transferCostEstimate: 4.6, currency: "EUR" },
  },
  LIS: {
    cityCode: "LIS",
    country: "Portugal",
    cityName: "Lisbon",
    centre: { lat: 38.7223, lon: -9.1393 },
    airport: { code: "LIS", lat: 38.7813, lon: -9.1359, transferMinutes: 25, transferCostEstimate: 1.5, currency: "EUR" },
  },
  PAR: {
    cityCode: "PAR",
    country: "France",
    cityName: "Paris",
    centre: { lat: 48.8566, lon: 2.3522 },
    airport: { code: "CDG", lat: 49.0097, lon: 2.5479, transferMinutes: 50, transferCostEstimate: 11.8, currency: "EUR" },
  },
  ROM: {
    cityCode: "ROM",
    country: "Italy",
    cityName: "Rome",
    centre: { lat: 41.9028, lon: 12.4964 },
    airport: { code: "FCO", lat: 41.8003, lon: 12.2389, transferMinutes: 45, transferCostEstimate: 14, currency: "EUR" },
  },
  AMS: {
    cityCode: "AMS",
    country: "Netherlands",
    cityName: "Amsterdam",
    centre: { lat: 52.3676, lon: 4.9041 },
    airport: { code: "AMS", lat: 52.3105, lon: 4.7683, transferMinutes: 20, transferCostEstimate: 6, currency: "EUR" },
  },
  BER: {
    cityCode: "BER",
    country: "Germany",
    cityName: "Berlin",
    centre: { lat: 52.52, lon: 13.405 },
    airport: { code: "BER", lat: 52.3667, lon: 13.5033, transferMinutes: 35, transferCostEstimate: 3.8, currency: "EUR" },
  },
  MAD: {
    cityCode: "MAD",
    country: "Spain",
    cityName: "Madrid",
    centre: { lat: 40.4168, lon: -3.7038 },
    airport: { code: "MAD", lat: 40.4936, lon: -3.5668, transferMinutes: 30, transferCostEstimate: 5, currency: "EUR" },
  },
  DUB: {
    cityCode: "DUB",
    country: "Ireland",
    cityName: "Dublin",
    centre: { lat: 53.3498, lon: -6.2603 },
    airport: { code: "DUB", lat: 53.4213, lon: -6.2701, transferMinutes: 25, transferCostEstimate: 8, currency: "EUR" },
  },
  PRG: {
    cityCode: "PRG",
    country: "Czechia",
    cityName: "Prague",
    centre: { lat: 50.0755, lon: 14.4378 },
    airport: { code: "PRG", lat: 50.1008, lon: 14.26, transferMinutes: 30, transferCostEstimate: 2.5, currency: "EUR" },
  },
  ATH: {
    cityCode: "ATH",
    country: "Greece",
    cityName: "Athens",
    centre: { lat: 37.9838, lon: 23.7275 },
    airport: { code: "ATH", lat: 37.9364, lon: 23.9445, transferMinutes: 40, transferCostEstimate: 9, currency: "EUR" },
  },
};

export function getCitiesInCountry(country: string): string[] {
  return Object.values(CITY_REGISTRY)
    .filter((c) => c.country.toLowerCase() === country.toLowerCase())
    .map((c) => c.cityCode);
}

export function haversineKm(a: { lat: number; lon: number }, b: { lat: number; lon: number }): number {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLon = ((b.lon - a.lon) * Math.PI) / 180;
  const lat1 = (a.lat * Math.PI) / 180;
  const lat2 = (b.lat * Math.PI) / 180;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
