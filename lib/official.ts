/** The wallet that deployed the launchpad. The launchpad records who launched each token, so this cannot be faked. */
export const OFFICIAL_WALLET = "0x78914B870f2cCc66dC42bD7D3fE1608B3fc35223";
/** The one official $BINK, launched by that wallet. */
export const OFFICIAL_TOKEN = "0x35A41220d572A4F77dAFa764680111A98eD5B862";

const BINK_NAME = /^(the|official)?bink(pad)?(fun)?(official|token|coin)?$/;
const usesName = (text: string) => BINK_NAME.test(text.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]/gu, ""));

/** "official" for Bink's own token, "copy" for anyone else using its name, null for every other token. */
export function officialStatus(t: { address: string; name: string; symbol: string }): "official" | "copy" | null {
  if (t.address.toLowerCase() === OFFICIAL_TOKEN.toLowerCase()) return "official";
  return usesName(t.name) || usesName(t.symbol) ? "copy" : null;
}
