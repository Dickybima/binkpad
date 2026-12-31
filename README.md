# Bink

A chat first token launchpad on X Layer. Every token opens in its own Uniswap v4 pool, paired with WOKB, USDG, USDC, USDe, USDT, xETH, xBTC or xSOL. Next.js, TypeScript, Tailwind and Solidity.

```bash
npm install
npm run dev
```

## Live contract

The launchpad runs at `0xDb4e2E852BfA9De759bdE92e2938A180FD3860CC` on X Layer. It has automated tests but no independent audit.

- `/treasury` withdraws Bink's share of the fees to the treasury wallet.
- `/deploy` creates another launchpad from your wallet. Set `NEXT_PUBLIC_LAUNCHPAD` to its address and rebuild to use it.
- Set `NEXT_PUBLIC_RPC_URL` to your own X Layer RPC. The public one limits request rates.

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

Rankings, search and creator fees cover the 300 newest launches. Beyond that the site needs an indexer.

## Languages

The site is in English and Simplified Chinese. English text is the key in `lib/zh.ts`; add a line there for every new text, and wrap it in `tr()` or `<T>`. The long pages keep both versions side by side: `app/docs/zh.tsx`, `app/terms`, `app/privacy`. `npm test` fails when a message has no Chinese version.

## Sign in

Privy handles sign in: installed wallets, WalletConnect and email. `NEXT_PUBLIC_PRIVY_APP_ID` overrides the app. Add each domain the site runs on to the allowed domains in the Privy dashboard. The app secret is not used and must not be added here.

## Coming soon

Autopilot.

Other scripts: `npm test`, `npm run typecheck`, `npm run build`.
