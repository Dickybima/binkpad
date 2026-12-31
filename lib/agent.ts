import "server-only";
import { amount as fmt, ago, isAddress, price, usd } from "./format";
import { getFees, getQuote, getToken, listTokens, MarketError } from "./market";
import { parseIntent } from "./intent";
import type { AgentReply, Token } from "./types";

const LISTS = {
  latest: "The newest tokens on the launchpad:",
  mcap: "The biggest tokens right now by market cap. The feed has no momentum ranking, so size is the best signal I have:",
  graduating: "Closest to the graduation line, among the 300 largest tokens:",
  graduated: "Recently graduated tokens:",
};

async function resolve(target: string): Promise<Token> {
  if (target === "newest" || target === "top") {
    const { tokens } = await listTokens(target === "newest" ? "latest" : "mcap", 50);
    const hit = tokens.find((t) => t.quote === "HYPE");
    if (hit) return hit;
  }
  return (await getToken(target)).token;
}

export async function answer(prompt: string, wallet: string): Promise<AgentReply> {
  const intent = parseIntent(prompt);
  try {
    switch (intent.kind) {
      case "list": {
        const { tokens } = await listTokens(intent.sort, 5);
        return { text: tokens.length ? LISTS[intent.sort] : "Nothing matches that right now.", tokens };
      }
      case "token": {
        const { token: t } = await getToken(intent.target);
        const change = t.change24h === null ? "" : `, ${t.change24h >= 0 ? "up" : "down"} ${Math.abs(t.change24h).toFixed(1)}% in 24 hours`;
        return {
          text: `${t.name} trades at ${price(t.priceUsd)}${change}. Market cap ${usd(t.marketCapUsd)}, 24 hour volume ${usd(t.volume24hUsd)}, ${t.holders.toLocaleString("en-US")} holders. Launched ${ago(t.launchedAt)}. Tickers are not unique, so check the contract address before acting.`,
          tokens: [t],
        };
      }
      case "quote": {
        if (!intent.target) return { text: "Which token? Give me a ticker like $BLOB or a contract address." };
        const t = await resolve(intent.target);
        if (t.quote !== "HYPE") return { text: `$${t.symbol} is paired with ${t.quote}. I can only quote HYPE pairs for now.`, tokens: [t] };
        let hype = intent.amount;
        if (intent.unit === "USD") {
          const { token } = await getToken(t.address);
          if (!token.quoteUsd) return { text: "I could not price HYPE just now. Try an amount in HYPE instead." };
          hype = intent.amount / token.quoteUsd;
        }
        const q = await getQuote(t.address, "buy", hype.toFixed(8));
        return {
          text: `${fmt(q.amountIn)} HYPE gets you about ${fmt(q.amountOut)} $${t.symbol} after the ${q.feePct}% trading fee. This is a live quote only: Bink cannot send swaps yet, so nothing was bought.`,
          tokens: [t],
        };
      }
      case "launch": {
        const query = new URLSearchParams();
        if (intent.name) query.set("name", intent.name);
        if (intent.symbol) query.set("symbol", intent.symbol);
        return {
          text: intent.name && intent.symbol ? `I filled in the launch form for ${intent.name} ($${intent.symbol}). Add a logo and check the fees there.` : "Tell me a name and a ticker, or fill in the launch form.",
          link: { href: `/launch${query.size ? `?${query}` : ""}`, label: "Open launch form" },
        };
      }
      case "fees": {
        if (!isAddress(wallet)) return { text: "Sign in with your wallet and I can look up your creator fees." };
        const f = await getFees(wallet);
        return {
          text: f.tokens.length ? `You can claim ${fmt(f.claimableHype)} HYPE (${usd(f.claimableUsd)}) across ${f.tokens.length} token${f.tokens.length === 1 ? "" : "s"}.` : "No tokens pay creator fees to this wallet.",
          link: { href: "/fees", label: "Open creator fees" },
        };
      }
      case "wallet":
        return { text: isAddress(wallet) ? "Your live balances are on the wallet page." : "Sign in with your wallet and I can show your balances.", link: { href: "/portfolio", label: "Open wallet" } };
      case "sell":
        return { text: "Bink cannot send swaps yet. You can still get an exact sell quote from the panel on any token page.", link: { href: "/launches", label: "Find a token" } };
      default:
        return { text: "I can list new, big or graduating tokens, look up a ticker or address, quote a buy in HYPE or dollars, start a launch form, and check creator fees. Try “How is $BLOB doing?”" };
    }
  } catch (e) {
    if (e instanceof MarketError) return { text: e.status === 404 ? "I could not find that token. Try its contract address." : e.message };
    throw e;
  }
}
