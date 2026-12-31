/** Each sale has its own address, so spending the money together means paying a fee to gather it. */
export type GatherPlan = {
  ids: string[]; gross: bigint; fee: bigint; net: bigint;
  /** "costly" is more than a tenth of the money; "pointless" would leave nothing. */
  worth: "ok" | "costly" | "pointless";
};

export function planGather(payments: { id: string; amount: bigint }[], feeFor: (count: number) => bigint): GatherPlan | null {
  if (payments.length === 0) return null;
  const gross = payments.reduce((sum, p) => sum + p.amount, 0n);
  const fee = feeFor(payments.length);
  const net = gross > fee ? gross - fee : 0n;
  return { ids: payments.map(p => p.id), gross, fee, net, worth: net === 0n ? "pointless" : fee * 10n > gross ? "costly" : "ok" };
}
