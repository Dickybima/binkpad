/** The wallet that deployed the launchpad. The launchpad records who launched each token, so this cannot be faked. */
export const OFFICIAL_WALLET = "0x78914B870f2cCc66dC42bD7D3fE1608B3fc35223";

const BINK_NAME = /^(the|official)?bink(pad)?(fun)?(official|token|coin)?$/;
const usesName = (text: string) => BINK_NAME.test(text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));

/** "official" for Bink's own token, "copy" for anyone else using its name, null for every other token. */
export function officialStatus(t: { name: string; symbol: string; creator: string }): "official" | "copy" | null {
  if (!usesName(t.name) && !usesName(t.symbol)) return null;
  return t.creator.toLowerCase() === OFFICIAL_WALLET.toLowerCase() ? "official" : "copy";
}
