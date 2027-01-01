// Today's exchange rates, kept for a few hours and shared by everyone, so the rate service is asked only a few times a day.
// It is asked for all currencies at once, and never learns about any shop or sale.
const FRESH_MS = 6 * 3600_000;
export const ratesTable = "CREATE TABLE IF NOT EXISTS rates (one INTEGER PRIMARY KEY CHECK (one = 1), at INTEGER NOT NULL, asked INTEGER NOT NULL, json TEXT NOT NULL)";

/** How much of each currency one US dollar buys. Rates by https://www.exchangerate-api.com */
export async function publicRates() {
  const res = await fetch("https://open.er-api.com/v6/latest/USD", { signal: AbortSignal.timeout(6000) });
  const got = await res.json();
  if (got.result !== "success") throw new Error("The rate service gave no rates");
  return { at: got.time_last_update_unix * 1000, rates: got.rates };
}

export function createRates({ db, getRates = publicRates }) {
  return async function today() {
    const { rows: [kept] } = await db.execute("SELECT at, asked, json FROM rates");
    if (kept && Date.now() - kept.asked < FRESH_MS) return { at: kept.at, rates: JSON.parse(kept.json) };
    try {
      const { at, rates } = await getRates();
      const clean = Object.fromEntries(Object.entries(rates).filter(([code, n]) => /^[A-Z]{3}$/.test(code) && Number.isFinite(n) && n > 0));
      await db.execute({
        sql: "INSERT INTO rates VALUES (1, ?, ?, ?) ON CONFLICT (one) DO UPDATE SET at = excluded.at, asked = excluded.asked, json = excluded.json",
        args: [at, Date.now(), JSON.stringify(clean)] });
      return { at, rates: clean };
    } catch (e) {
      // The phone decides if this is too old to use.
      if (kept) return { at: kept.at, rates: JSON.parse(kept.json) };
      throw e;
    }
  };
}
