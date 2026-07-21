import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  // Amadeus for Developers' self-service tier was shut down permanently on 2026-07-17.
  // Kept optional, not required, since amadeus/hotels.ts + amadeus/ratings.ts (accommodation
  // search) still reference it and degrade gracefully per-request rather than needing this at startup.
  AMADEUS_CLIENT_ID: z.string().optional(),
  AMADEUS_CLIENT_SECRET: z.string().optional(),
  AMADEUS_ENV: z.enum(["test", "production"]).default("test"),
  KIWI_API_KEY: z.string().min(1, "KIWI_API_KEY is required"),
  SERPAPI_API_KEY: z.string().optional(),
  TRAVELPAYOUTS_TOKEN: z.string().optional(),
  TRAVELPAYOUTS_MARKER: z.string().optional(),
  TELEGRAM_BOT_TOKEN: z.string().optional(),
  TELEGRAM_CHAT_ID: z.string().optional(),
  DB_PATH: z.string().default("./data/farehawk.db"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Lazily validated so `--help` and other non-API commands don't require every key up front. */
export function loadEnv(): Env {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join(".")}: ${i.message}`).join("\n");
    throw new Error(`Invalid environment configuration:\n${issues}\n\nCopy .env.example to .env and fill in your keys.`);
  }
  cached = parsed.data;
  return cached;
}
