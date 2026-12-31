# Bink

An onchain agent interface for the token launchpad on Elysium. Next.js, TypeScript and Tailwind.

```bash
npm install
npm run dev
```

Other scripts: `npm test`, `npm run typecheck`, `npm run build`.

Settings are optional and listed in `.env.example`.

## Data sources

- Market data, quotes and creator fees: the public API at `MARKET_API_URL`, by default Kekr's (`lib/market.ts`).
- Balances: Elysium RPC (`lib/chain.ts`).
- Model catalog: OpenRouter's public model list.

## Not connected yet

Swaps, launches, fee claims, Autopilot, the LLM gateway and API keys. The interface labels each one as not open.
