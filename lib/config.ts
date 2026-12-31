import type { Address } from "viem";

export const CHAIN = {
  id: 196,
  name: "X Layer",
  gas: "OKB",
  rpc: process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.xlayer.tech",
  explorer: "https://www.okx.com/web3/explorer/xlayer",
};

/** Empty until the launchpad contract is deployed. */
export const LAUNCHPAD = (process.env.NEXT_PUBLIC_LAUNCHPAD || "") as Address | "";

export const CLUB_MIN = 1_000_000;
export const BINK_TOKEN = process.env.NEXT_PUBLIC_BINK_TOKEN || "";
export const X_URL = process.env.NEXT_PUBLIC_X_URL || "https://x.com/binkpad_fun";
export const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL || "";
