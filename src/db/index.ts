import Database from "better-sqlite3";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { loadEnv } from "../config/env.js";

let db: Database.Database | undefined;

export function getDb(): Database.Database {
  if (db) return db;
  const env = loadEnv();
  mkdirSync(dirname(env.DB_PATH), { recursive: true });
  db = new Database(env.DB_PATH);
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE IF NOT EXISTS flight_price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      search_key TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_date TEXT NOT NULL,
      return_date TEXT,
      carrier_code TEXT NOT NULL,
      price REAL NOT NULL,
      currency TEXT NOT NULL,
      checked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_flight_history_search_key ON flight_price_history(search_key, checked_at);

    CREATE TABLE IF NOT EXISTS accommodation_price_history (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      search_key TEXT NOT NULL,
      listing_id TEXT NOT NULL,
      city TEXT NOT NULL,
      check_in TEXT NOT NULL,
      check_out TEXT NOT NULL,
      price_total REAL NOT NULL,
      currency TEXT NOT NULL,
      checked_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_accom_history_search_key ON accommodation_price_history(search_key, checked_at);
  `);
  return db;
}

export function searchKeyForFlight(origin: string, destination: string, departureDate: string, returnDate?: string): string {
  return `${origin}-${destination}-${departureDate}-${returnDate ?? "oneway"}`;
}

export function recordFlightPrice(entry: {
  origin: string;
  destination: string;
  departureDate: string;
  returnDate?: string;
  carrierCode: string;
  price: number;
  currency: string;
}): void {
  const key = searchKeyForFlight(entry.origin, entry.destination, entry.departureDate, entry.returnDate);
  getDb()
    .prepare(
      `INSERT INTO flight_price_history (search_key, origin, destination, departure_date, return_date, carrier_code, price, currency)
       VALUES (@key, @origin, @destination, @departureDate, @returnDate, @carrierCode, @price, @currency)`
    )
    .run({ key, ...entry, returnDate: entry.returnDate ?? null });
}

export function lowestPriorFlightPrice(searchKey: string, beforeId?: number): number | undefined {
  const row = getDb()
    .prepare(
      `SELECT MIN(price) AS min_price FROM flight_price_history WHERE search_key = ? ${beforeId ? "AND id < ?" : ""}`
    )
    .get(...(beforeId ? [searchKey, beforeId] : [searchKey])) as { min_price: number | null };
  return row.min_price ?? undefined;
}
