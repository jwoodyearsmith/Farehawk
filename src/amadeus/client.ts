import { loadEnv } from "../config/env.js";

const HOSTS = {
  test: "https://test.api.amadeus.com",
  production: "https://api.amadeus.com",
} as const;

let tokenCache: { token: string; expiresAt: number } | undefined;

async function getAccessToken(): Promise<string> {
  const env = loadEnv();
  if (tokenCache && tokenCache.expiresAt > Date.now() + 5_000) {
    return tokenCache.token;
  }
  if (!env.AMADEUS_CLIENT_ID || !env.AMADEUS_CLIENT_SECRET) {
    throw new Error("Amadeus credentials not set (AMADEUS_CLIENT_ID/AMADEUS_CLIENT_SECRET) — the self-service tier this app used was shut down 2026-07-17, so this is expected unless you have a replacement key");
  }

  const res = await fetch(`${HOSTS[env.AMADEUS_ENV]}/v1/security/oauth2/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: env.AMADEUS_CLIENT_ID,
      client_secret: env.AMADEUS_CLIENT_SECRET,
    }),
  });

  if (!res.ok) {
    throw new Error(`Amadeus auth failed: ${res.status} ${await res.text()}`);
  }

  const body = (await res.json()) as { access_token: string; expires_in: number };
  tokenCache = { token: body.access_token, expiresAt: Date.now() + body.expires_in * 1000 };
  return tokenCache.token;
}

export async function amadeusGet<T>(path: string, params: Record<string, string | number | boolean | undefined>): Promise<T> {
  const env = loadEnv();
  const token = await getAccessToken();
  const url = new URL(`${HOSTS[env.AMADEUS_ENV]}${path}`);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined) url.searchParams.set(key, String(value));
  }

  const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
  if (!res.ok) {
    throw new Error(`Amadeus request failed [${path}]: ${res.status} ${await res.text()}`);
  }
  return (await res.json()) as T;
}
