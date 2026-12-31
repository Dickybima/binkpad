import "server-only";
import { amount as fmt, plain, ago, isAddress, price, usd } from "./format";
import { officialStatus } from "./official";
import { quoteOf } from "./quotes";
import { getFees, getQuote, getToken, listTokens, MarketError, quotePrices } from "./market";
import { parseIntent } from "./intent";
import type { AgentReply, Token } from "./types";

const LISTS = {
  latest: "The newest tokens on Bink:",
  mcap: "The biggest tokens right now by market cap. I rank by size, not momentum:",
};

const caution = (t: Token) => (officialStatus(t) === "copy" ? "Careful: this uses the Bink name but it is not Bink's token. " : "");

/** Buyers of a WOKB pair can pay in plain OKB, so that is what the chat calls it. */
const unit = (t: Token) => (t.quote === "WOKB" ? "OKB" : t.quote);

async function resolve(target: string): Promise<Token> {
  if (target === "newest" || target === "top") {
    const { tokens } = await listTokens(target === "newest" ? "latest" : "mcap", 1);
    if (tokens[0]) return tokens[0];
    throw new MarketError("No tokens have launched on Bink yet.", 503);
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
          text: `${caution(t)}${t.name} trades at ${price(t.priceUsd)}${change}. Market cap ${usd(t.marketCapUsd)}, 24 hour volume ${usd(t.volume24hUsd)}. Launched ${ago(t.createdAt)}. Tickers are not unique, so check the contract address before acting.`,
          tokens: [t],
        };
      }
      case "quote": {
        if (!intent.target) return { text: "Which token? Give me a ticker like $BINK or a contract address." };
        const t = await resolve(intent.target);
        if (!intent.amount) return { text: `${caution(t)}How much $${t.symbol} do you want to buy? Pick an amount below.`, trade: { token: t, side: "buy", amount: "" } };
        // Requests come in OKB or dollars; the pool may be paired with something else.
        let pay = intent.amount;
        if (intent.unit !== t.quote) {
          const from = intent.unit === "USD" ? 1 : (await quotePrices()).OKB;
          if (!from || !t.quoteUsd) return { text: `I could not price that just now. Enter an amount in ${unit(t)} below instead.`, trade: { token: t, side: "buy", amount: "" } };
          pay = (intent.amount * from) / t.quoteUsd;
        }
        const size = plain(pay, quoteOf(t.quote).decimals);
        const q = await getQuote(t.address, "buy", size);
        return {
          text: `${caution(t)}${fmt(Number(q.amountIn))} ${unit(t)} gets you about ${fmt(Number(q.amountOut))} $${t.symbol} after the ${q.feePct}% trading fee. Nothing is bought until you confirm it in your wallet.`,
          trade: { token: t, side: "buy", amount: size },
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
          text: f.tokens.length ? `You can claim ${f.totalUsd === null ? "fees" : usd(f.totalUsd)} across ${f.tokens.length} token${f.tokens.length === 1 ? "" : "s"}.` : "No tokens pay creator fees to this wallet.",
          link: { href: "/fees", label: "Open creator fees" },
        };
      }
      case "wallet":
        return { text: isAddress(wallet) ? "Your live balances are on the wallet page." : "Sign in with your wallet and I can show your balances.", link: { href: "/portfolio", label: "Open wallet" } };
      case "sell": {
        if (!intent.target) return { text: "Which token do you want to sell? Give me its ticker or contract address." };
        const t = await resolve(intent.target);
        return { text: `${caution(t)}Choose how much $${t.symbol} to sell below. You will see the ${t.quote} you get before anything is sent.`, trade: { token: t, side: "sell", amount: "" } };
      }
      default:
        return { text: "I can list new or big tokens, look up a ticker or address, prepare a buy in OKB or dollars, prepare a sale, start a launch form, and check creator fees. Try “How is $BINK doing?”" };
    }
  } catch (e) {
    if (e instanceof MarketError) return { text: e.status === 404 ? "I could not find that token. Try its contract address." : e.message };
    throw e;
  }
}
