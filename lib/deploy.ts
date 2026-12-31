import { encodeAbiParameters, getAddress, keccak256, numberToHex, type Address, type Hex } from "viem";
import { QUOTES } from "./quotes.ts";
import { POOL_MANAGER } from "./uniswap.ts";

/** Standard CREATE2 factory, present on X Layer. It takes a 32 byte salt followed by the init code. */
export const CREATE2_FACTORY: Address = "0x4e59b44847b379578588920cA78FbF26c0B4956C";

/**
 * Uniswap v4 reads a hook's permissions from the last 14 bits of its address. Bink needs
 * beforeInitialize, beforeSwap, afterSwap and both swap return deltas.
 */
const MASK = 0x3fffn;
const FLAGS = (1n << 13n) | (1n << 7n) | (1n << 6n) | (1n << 3n) | (1n << 2n);

/** Finds a salt that gives the launchpad a valid hook address. Takes about 16,000 tries on average. */
export function planDeployment(bytecode: Hex, treasury: Address, seed: bigint): { address: Address; data: Hex } {
  const init = (bytecode + encodeAbiParameters(
    [{ type: "address" }, { type: "address" }, { type: "tuple[]", components: [{ name: "currency", type: "address" }, { name: "startTick", type: "int24" }] }],
    [POOL_MANAGER, treasury, QUOTES.map((q) => ({ currency: q.address, startTick: q.startTick }))],
  ).slice(2)) as Hex;
  const tail = keccak256(init).slice(2);
  const head = `0xff${CREATE2_FACTORY.slice(2)}`;
  for (let i = 0n; ; i++) {
    const salt = numberToHex((seed + i) % (1n << 256n), { size: 32 });
    const hash = keccak256(`${head}${salt.slice(2)}${tail}` as Hex);
    if ((BigInt(hash) & MASK) === FLAGS) return { address: getAddress(`0x${hash.slice(26)}`), data: `${salt}${init.slice(2)}` as Hex };
  }
}
