// Shops price in their own money and get paid in USDT or USDC. Whole numbers only, like the rest of the app.

export const CURRENCIES: Record<string, string> = {
  NGN: "Nigerian naira", GHS: "Ghanaian cedi", KES: "Kenyan shilling", ZAR: "South African rand", XOF: "West African CFA franc",
  XAF: "Central African CFA franc", UGX: "Ugandan shilling", TZS: "Tanzanian shilling", RWF: "Rwandan franc", ETB: "Ethiopian birr",
  EGP: "Egyptian pound", MAD: "Moroccan dirham", ZMW: "Zambian kwacha", USD: "US dollar", EUR: "Euro", GBP: "British pound",
  INR: "Indian rupee", PKR: "Pakistani rupee", PHP: "Philippine peso", IDR: "Indonesian rupiah", VND: "Vietnamese dong",
  BRL: "Brazilian real", MXN: "Mexican peso", ARS: "Argentine peso", TRY: "Turkish lira", AED: "UAE dirham",
};
export const isCurrency = (code: unknown): code is string => typeof code === "string" && Object.hasOwn(CURRENCIES, code);

/** A price in the shop's money, in hundredths, so 15,000 naira is "1500000". */
export type Price = { code: string; amount: string };
/** How a shop prices its goods. Without a rate of its own, it uses today's rate. */
export type Pricing = { code: string; rate?: string };

const RATE = 1_000_000n;

/** Reads "1,450" or "1388.94": how much of the shop's money makes one dollar coin. */
export function parseRate(text: string): bigint | null {
  const t = text.trim();
  if (!/^(\d{1,9}|\d{1,3}(,\d{3}){1,2})(\.\d{1,6})?$/.test(t)) return null;
  const [whole = "0", part = ""] = t.replaceAll(",", "").split(".");
  const rate = BigInt(whole) * RATE + BigInt(part.padEnd(6, "0"));
  return rate > 0n ? rate : null;
}

/** Rounds up to the next cent, so the shop is never paid less than its price. */
export function toToken(hundredths: bigint, rate: bigint, decimals: number): bigint {
  const cents = (hundredths * RATE + rate - 1n) / rate;
  return cents * 10n ** BigInt(decimals - 2);
}

export function showPrice({ code, amount }: Price): string {
  const n = BigInt(amount), digits = n % 100n ? 2 : 0;
  return new Intl.NumberFormat("en", {
    style: "currency", currency: code, currencyDisplay: "narrowSymbol", minimumFractionDigits: digits, maximumFractionDigits: digits,
  }).format(Number(n) / 100);
}

/** Older than this and we would rather say "no rate" than use a wrong one. */
const TOO_OLD_MS = 3 * 24 * 3600_000;

export type Rates = { rates: Record<string, number>; at: number };
export async function todaysRates(): Promise<Rates> {
  const res = await fetch("/api/rates", { signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`Server said ${res.status}`);
  const got = await res.json() as Rates;
  if (!(Date.now() - got.at < TOO_OLD_MS)) throw new Error("The rate is too old");
  return got;
}

/** The rate to use now, as text a person can read, or null when there isn't one. */
export const rateNow = (pricing: Pricing, today?: Rates): string | null => {
  if (pricing.rate) return pricing.rate;
  const n = today?.rates[pricing.code];
  return n && n > 0 ? n.toFixed(n < 10 ? 4 : 2) : null;
};
