import type { Address } from "viem";

export const CHAIN = {
  id: 196,
  name: "X Layer",
  gas: "OKB",
  rpc: process.env.NEXT_PUBLIC_RPC_URL || "https://rpc.xlayer.tech",
  explorer: "https://www.okx.com/web3/explorer/xlayer",
};

/** The live BinkLaunchpad on X Layer. Override it to test against another deployment. */
export const LAUNCHPAD = (process.env.NEXT_PUBLIC_LAUNCHPAD || "0xDb4e2E852BfA9De759bdE92e2938A180FD3860CC") as Address | "";

/** Bink's own test launches. They stay on chain and can be claimed and opened by address, but no list or count shows them. */
export const HIDDEN_TOKENS = ["0xF4305fE1C51626f40945Eb4B92c4c5Ef110eBd04"].map((a) => a.toLowerCase());

/** Public identifier of the Privy app that handles sign in. The app secret is not needed here and must never be added. */
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmybb8ork00lx0hl6xxioqsnv";

export const X_URL = process.env.NEXT_PUBLIC_X_URL || "https://x.com/binkpad_fun";
export const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL || "";

/** Public address of the site, used for canonical links and link previews. */
export const SITE_URL = "https://www.binkpad.fun";
