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

/** Launches that no list, count or ticker lookup shows. They stay on chain, and can still be opened by address, traded and claimed. */
export const HIDDEN_TOKENS = [
  "0xF4305fE1C51626f40945Eb4B92c4c5Ef110eBd04", // Bink's own test launch
  // Copies using the Bink name and logo, all from 0xC75EE7d30D19Db6aa8AD2f6b8A353f869955B009
  "0xEa9B26f0d3FC27b52D7EB5dFc334cD104202149F", // Binkpad $BINK
  "0xfeDB6B1148e5EF7641FD7bAE30B5062a3c677e8b", // Binkcat $BCAT
  "0xF86d51B0A2c3ef6aCf86470D291B2A94E7e64F37", // Binkdog $BDOG
  "0x497FB81b6347A17b4042421F0e161cA22Dc7E37F", // Binkcat $BCAT, second launch
].map((a) => a.toLowerCase());

/** Public identifier of the Privy app that handles sign in. The app secret is not needed here and must never be added. */
export const PRIVY_APP_ID = process.env.NEXT_PUBLIC_PRIVY_APP_ID || "cmybb8ork00lx0hl6xxioqsnv";

export const X_URL = process.env.NEXT_PUBLIC_X_URL || "https://x.com/binkpad_fun";
export const SUPPORT_URL = process.env.NEXT_PUBLIC_SUPPORT_URL || "";

/** Public address of the site, used for canonical links and link previews. */
export const SITE_URL = "https://www.binkpad.fun";
