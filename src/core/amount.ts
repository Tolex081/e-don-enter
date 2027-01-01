const MAX_WHOLE = 1_000_000n;

export type Parsed = { ok: true; units: bigint } | { ok: false; error: string };

/** Reads what a person typed. Never goes through a floating-point number. */
export function parseAmount(text: string, decimals: number, maxWhole = MAX_WHOLE): Parsed {
  const t = text.trim();
  if (!t) return { ok: false, error: "Type the amount first." };
  // Commas are allowed only as thousands separators, so "12,5" is never read as 125.
  if (!/^(\d+|\d{1,3}(,\d{3})+)(\.\d*)?$/.test(t) && !/^\.\d+$/.test(t))
    return { ok: false, error: "Use numbers only, like 25 or 25.50." };
  const [whole = "", cents = ""] = t.replaceAll(",", "").split(".");
  if (cents.length > 2) return { ok: false, error: "Use at most 2 digits after the point." };
  const units = BigInt(whole || "0") * 10n ** BigInt(decimals) + BigInt(cents.padEnd(decimals, "0"));
  if (units === 0n) return { ok: false, error: "The amount must be more than 0." };
  if (units > maxWhole * 10n ** BigInt(decimals)) return { ok: false, error: "That amount is too large." };
  return { ok: true, units };
}

/**
 * Shows units as a person reads them. Money is never made to look like more than it is:
 * anything that does not fit in 2 decimals is shown in full.
 */
export function formatAmount(units: bigint, decimals: number): string {
  const base = 10n ** BigInt(decimals);
  const whole = (units / base).toString().replace(/\B(?=(\d{3})+$)/g, ",");
  const cents = (units % base).toString().padStart(decimals, "0").replace(/0+$/, "");
  return cents ? `${whole}.${cents.padEnd(2, "0")}` : whole;
}
