export const BNB_CHAIN = 56;

export type Symbol = "USDT" | "USDC";
export type Token = { symbol: Symbol; address: string; decimals: number };

// Contract addresses on BNB Chain. A payment counts only if its contract matches;
// the name on a token proves nothing, because anyone can create one called "USDT".
export const TOKENS: Record<Symbol, Token> = {
  USDT: { symbol: "USDT", address: "0x55d398326f99059ff775485246999027b3197955", decimals: 18 },
  USDC: { symbol: "USDC", address: "0x8ac76a51cc950d9822d68b83fe1ad97b32cd580d", decimals: 18 },
};
