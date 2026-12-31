/** One payment that reached a sale's private address. */
export type Payment = {
  id: string;
  chainId: number;
  token: string;
  amount: bigint;
  /** Milliseconds since 1970. */
  at: number;
  settled: boolean;
  /** The owner has already moved this money to their own account. */
  collected?: boolean;
};

export type Expected = { amount: bigint; token: string; chainId: number };

export type Check =
  | { kind: "offline" }
  | { kind: "waiting" }
  | { kind: "wrong-token" }
  | { kind: "short"; entered: bigint; remaining: bigint }
  | { kind: "paid"; entered: bigint; extra: bigint };

const counts = (p: Payment, e: Expected) =>
  p.chainId === e.chainId && p.token.toLowerCase() === e.token.toLowerCase();

export const totalEntered = (expected: Expected, payments: Payment[]) =>
  payments.filter(p => p.settled && counts(p, expected)).reduce((sum, p) => sum + p.amount, 0n);

/** The one place that decides whether a sale is paid. `null` means we could not look. */
export function checkSale(expected: Expected, payments: Payment[] | null): Check {
  if (!payments) return { kind: "offline" };
  const entered = totalEntered(expected, payments);
  if (entered >= expected.amount) return { kind: "paid", entered, extra: entered - expected.amount };
  if (entered > 0n) return { kind: "short", entered, remaining: expected.amount - entered };
  if (payments.some(p => p.settled && !counts(p, expected))) return { kind: "wrong-token" };
  return { kind: "waiting" };
}

/**
 * Money that arrived after the attendant cancelled. It compares with what the attendant had seen,
 * not with the time, because two phones' clocks rarely agree.
 */
export function lateAmount(expected: Expected, payments: Payment[], seenAtCancel?: bigint): bigint {
  if (seenAtCancel === undefined) return 0n;
  const total = totalEntered(expected, payments);
  return total > seenAtCancel ? total - seenAtCancel : 0n;
}
