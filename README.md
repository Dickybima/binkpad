# Bink

A chat first token launchpad on X Layer. Every token opens in its own Uniswap v4 pool, paired with WOKB, USDG, USDC, USDe, USDT, xETH, xBTC or xSOL. Next.js, TypeScript, Tailwind and Solidity.

```bash
npm install
npm run dev
```

## Going live

1. Get the launchpad contract independently audited. It has automated tests but no audit.
2. Run the site and open `/deploy`. Sign in, choose the treasury wallet and confirm. This needs a little OKB for gas.
3. Set `NEXT_PUBLIC_LAUNCHPAD` to the address it shows and rebuild. Until then the site shows no tokens and launching is off.
4. Set `NEXT_PUBLIC_RPC_URL` to your own X Layer RPC. The public one limits request rates.

All settings are in `.env.example`.

## Contracts

`contracts/BinkLaunchpad.sol` creates a fixed supply token (`BinkToken.sol`), puts all of it in a new v4 pool, and keeps the position. There is no function to remove liquidity. The launchpad is also the hook of every pool, so it charges the trading fee (1, 2, 3, 5 or 10%) in the pair currency on buys and sells alike. Fees are split 80% to the fee recipient and 20% to the treasury. Name, logo and links are stored on chain.

```bash
npm run contracts:build   # writes contracts/BinkLaunchpad.json
npm run contracts:test    # runs against local forks of X Layer, about a minute
```

The currencies and their opening prices are in `lib/quotes.ts`, and the launchpad is deployed with that list. The treasury can add more later with `setQuote`; add them to `lib/quotes.ts` too so the site shows them.

## Data sources

- Tokens, prices, quotes, fees, balances: X Layer RPC (`lib/market.ts`, `lib/rpc.ts`).
- Trade history, 24h volume and change: GeckoTerminal, which takes a few minutes to index a new pool.
- OKB in dollars: CoinGecko, then GeckoTerminal.
- Model catalog: OpenRouter.

Rankings, search and creator fees cover the 300 newest launches. Beyond that the site needs an indexer.

## Not open yet

Autopilot, the LLM gateway and API keys.

Other scripts: `npm test`, `npm run typecheck`, `npm run build`.
