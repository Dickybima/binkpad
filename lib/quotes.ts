import { zeroAddress, type Address } from "viem";

export type QuoteSymbol = "OKB" | "WOKB" | "USDT" | "USDC" | "USDG" | "USDe" | "xETH" | "xBTC" | "xSOL";
export type QuoteToken = { symbol: QuoteSymbol; address: Address; decimals: number; startTick: number; opens: string; stable: boolean };

/**
 * Currencies a token can be paired with. The launchpad is deployed with exactly this list.
 * Every pair opens near $2,700 at the prices of late December 2026; `startTick` fixes that amount.
 */
export const QUOTES: QuoteToken[] = [
  { symbol: "WOKB", address: "0xe538905cf8410324e03a5a23c1c177a474d59b2b", decimals: 18, startTick: 173_200, opens: "30 WOKB", stable: false },
  { symbol: "USDG", address: "0x4ae46a509f6b1d9056937ba4500cb143933d2dc8", decimals: 6, startTick: 404_600, opens: "$2,700", stable: true },
  { symbol: "USDC", address: "0xb6ceceab302e2e4948951ee7843fc24e92933061", decimals: 6, startTick: 404_600, opens: "$2,700", stable: true },
  { symbol: "USDe", address: "0x5d3a1ff2b6bab83b63cd9ad0787074081a52ef34", decimals: 18, startTick: 128_200, opens: "$2,700", stable: true },
  { symbol: "USDT", address: "0x779ded0c9e1022225f8e0630b35a9b54be713736", decimals: 6, startTick: 404_600, opens: "$2,700", stable: true },
  { symbol: "xETH", address: "0xe7b000003a45145decf8a28fc755ad5ec5ea025a", decimals: 18, startTick: 202_400, opens: "1.6 xETH", stable: false },
  { symbol: "xBTC", address: "0xb7c00000bcdeef966b20b3d884b98e64d2b06b4f", decimals: 8, startTick: 467_000, opens: "0.053 xBTC", stable: false },
  { symbol: "xSOL", address: "0x505000008de8748dbd4422ff4687a4fc9beba15b", decimals: 9, startTick: 376_600, opens: "44 xSOL", stable: false },
];

/** Plain OKB. The contract takes it once the treasury opens it on the treasury page; it then replaces WOKB in the launch form. */
export const NATIVE: QuoteToken = { symbol: "OKB", address: zeroAddress, decimals: 18, startTick: 173_200, opens: "30 OKB", stable: false };
const ALL = [NATIVE, ...QUOTES];

/** Every currency a token may be paired with, whether or not new launches can still pick it. */
export const ALL_QUOTES = ALL;
/** What the launch form offers. WOKB only stands in until the OKB pair is open. */
export const launchQuotes = (okbOpen: boolean) => (okbOpen ? [NATIVE, ...QUOTES.filter((q) => q.symbol !== "WOKB")] : QUOTES);

export const quoteOf = (symbol: QuoteSymbol) => ALL.find((q) => q.symbol === symbol)!;
export const quoteAt = (address: string) => ALL.find((q) => q.address.toLowerCase() === address.toLowerCase());
export const isNative = (q: QuoteToken) => q.address === zeroAddress;
