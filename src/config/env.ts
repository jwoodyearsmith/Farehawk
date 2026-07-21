import "dotenv/config";
import { z } from "zod";

const schema = z.object({
  AMADEUS_CLIENT_ID: z.string().min(1, "AMADEUS_CLIENT_ID is required"),
  AMADEUS_CLIENT_SECRET: z.string().min(1, "AMADEUS_CLIENT_SECRET is required"),
  AMADEUS_ENV: z.enum(["test", "production"]).default("test"),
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
