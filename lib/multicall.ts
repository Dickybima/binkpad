import { units } from "./format.ts";

/** Multicall3 lives at the same address on every chain that has it, X Layer included. */
export const MULTICALL: `0x${string}` = "0xcA11bde05977b3631167028862bE2a173976CA11";

const word = (n: number | bigint) => n.toString(16).padStart(64, "0");
const addr = (a: string) => a.slice(2).toLowerCase().padStart(64, "0");

/** aggregate3 calldata: getEthBalance(wallet) followed by balanceOf(wallet) on each token. */
export function encodeBalances(wallet: string, tokens: string[]): string {
  const calls = [{ to: MULTICALL, sig: "4d2301cc" }, ...tokens.map((to) => ({ to, sig: "70a08231" }))];
  // Each tuple: target, allowFailure, offset to bytes, bytes length (36), then 36 bytes padded to 64.
  const tuples = calls.map((c) => addr(c.to) + word(1) + word(0x60) + word(36) + (c.sig + addr(wallet)).padEnd(128, "0"));
  const size = 6 * 32;
  const offsets = calls.map((_, i) => word(calls.length * 32 + i * size));
  return `0x82ad56cb${word(0x20)}${word(calls.length)}${offsets.join("")}${tuples.join("")}`;
}

/** One entry per call; null when that call failed, so a failure is never mistaken for a zero balance. */
export function decodeBalances(hex: string): (number | null)[] {
  const data = hex.slice(2);
  const at = (byte: number) => BigInt(`0x${data.slice(byte * 2, byte * 2 + 64)}`);
  const start = Number(at(0));
  const base = start + 32;
  return Array.from({ length: Number(at(start)) }, (_, i) => {
    const tuple = base + Number(at(base + i * 32));
    const bytes = tuple + Number(at(tuple + 32));
    return at(tuple) === 1n && at(bytes) >= 32n ? units(at(bytes + 32)) : null;
  });
}
