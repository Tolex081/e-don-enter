import { describe, expect, it } from "vitest";
import { formatAmount, parseAmount } from "../src/core/amount";
import { checkSale, lateAmount, type Payment } from "../src/core/check";
import { BNB_CHAIN, TOKENS } from "../src/core/tokens";

const u = (t: string) => { const p = parseAmount(t, 18); if (!p.ok) throw new Error(p.error); return p.units; };
const sale = { amount: u("25"), token: TOKENS.USDT.address, chainId: BNB_CHAIN };
const pay = (amount: bigint, over: Partial<Payment> = {}): Payment =>
  ({ id: "x", chainId: BNB_CHAIN, token: TOKENS.USDT.address, amount, at: 1000, settled: true, ...over });

describe("payment check rules in PLAN.md", () => {
  it("nothing yet: waiting", () => expect(checkSale(sale, [])).toEqual({ kind: "waiting" }));
  it("20 of 25: short, never paid", () =>
    expect(checkSale(sale, [pay(u("20"))])).toEqual({ kind: "short", entered: u("20"), remaining: u("5") }));
  it("20 then 5: paid", () =>
    expect(checkSale(sale, [pay(u("20")), pay(u("5"))])).toEqual({ kind: "paid", entered: u("25"), extra: 0n }));
  it("exactly 25: paid", () => expect(checkSale(sale, [pay(u("25"))]).kind).toBe("paid"));
  it("25.5: paid with 0.5 extra", () =>
    expect(checkSale(sale, [pay(u("25.5"))])).toEqual({ kind: "paid", entered: u("25.5"), extra: u("0.5") }));
  it("a fake USDT: wrong token", () =>
    expect(checkSale(sale, [pay(u("25"), { token: "0x" + "ab".repeat(20) })])).toEqual({ kind: "wrong-token" }));
  it("cannot look: offline, never paid", () => expect(checkSale(sale, null)).toEqual({ kind: "offline" }));
  it("paid after cancelling: marked late", () => {
    expect(lateAmount(sale, [pay(u("25"))], 0n)).toBe(u("25"));
    expect(lateAmount(sale, [pay(u("20"))], u("20"))).toBe(0n);
    expect(lateAmount(sale, [pay(u("20")), pay(u("5"))], u("20"))).toBe(u("5"));
    expect(lateAmount(sale, [pay(u("25"))])).toBe(0n);
  });
});

describe("ways a customer could try to cheat", () => {
  it("one smallest unit short is still short", () =>
    expect(checkSale(sale, [pay(u("25") - 1n)]).kind).toBe("short"));
  it("a payment that has not settled does not count", () =>
    expect(checkSale(sale, [pay(u("25"), { settled: false })])).toEqual({ kind: "waiting" }));
  it("the right token on another chain does not count", () =>
    expect(checkSale(sale, [pay(u("25"), { chainId: 1 })]).kind).toBe("wrong-token"));
  it("fake tokens cannot top up a short payment", () =>
    expect(checkSale(sale, [pay(u("20")), pay(u("5"), { token: "0x" + "ab".repeat(20) })]).kind).toBe("short"));
  it("USDC does not pay a USDT sale", () =>
    expect(checkSale(sale, [pay(u("25"), { token: TOKENS.USDC.address })]).kind).toBe("wrong-token"));
  it("the contract address matches in any letter case", () =>
    expect(checkSale(sale, [pay(u("25"), { token: "0x55d398326f99059fF775485246999027B3197955" })]).kind).toBe("paid"));
});

describe("amounts", () => {
  it.each([["25", "25"], ["25.5", "25.50"], ["1,000", "1,000"], ["1000000", "1,000,000"], [".5", "0.50"], ["7.", "7"]])(
    "%s reads back as %s", (a, b) => expect(formatAmount(u(a), 18)).toBe(b));
  it.each(["", "0", "0.00", "12,5", "1,00", "-5", "1e3", "abc", "1.234", "1000001", "1.2.3", "."])(
    "refuses %j", t => expect(parseAmount(t, 18).ok).toBe(false));
  it("never rounds up a short amount", () => expect(formatAmount(u("25") - 1n, 18)).toBe("24.999999999999999999"));
});
