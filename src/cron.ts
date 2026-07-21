import cron from "node-cron";
import { checkWatchedFlights } from "./flights/monitor.js";

const SCHEDULE = process.env.FAREHAWK_CRON_SCHEDULE ?? "0 */4 * * *"; // every 4 hours by default

console.log(`[cron] Farehawk flight watcher starting, schedule: "${SCHEDULE}"`);

async function runOnce() {
  try {
    await checkWatchedFlights();
  } catch (err) {
    console.error("[cron] check-flights run failed:", err);
  }
}

runOnce();
cron.schedule(SCHEDULE, runOnce);
