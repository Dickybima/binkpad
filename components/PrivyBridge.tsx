"use client";
import { PrivyProvider, useConnectOrCreateWallet, useConnectWallet, useExportWallet, usePrivy, useWallets, type ConnectedWallet } from "@privy-io/react-auth";
import { useEffect, useRef } from "react";
import { defineChain } from "viem";
import { CHAIN, PRIVY_APP_ID, SITE_URL } from "@/lib/config";

const xLayer = defineChain({
  id: CHAIN.id,
  name: CHAIN.name,
  nativeCurrency: { name: CHAIN.gas, symbol: CHAIN.gas, decimals: 18 },
  rpcUrls: { default: { http: [CHAIN.rpc] } },
  blockExplorers: { default: { name: "OKX Explorer", url: CHAIN.explorer } },
});

/** What the page needs to know about a wallet. The live object stays here, because Privy replaces it often. */
export type Known = { address: string; client: string };
export type Session = { ready: boolean; wallets: Known[]; wallet: (address: string) => ConnectedWallet | undefined; connect: () => void; email: () => void; logout: () => Promise<void>; exportKey: (address: string) => Promise<void> };
type Props = { onChange: (s: Session) => void; onConnect: (w: Known) => void; onError: (code: string) => void };

/** Runs Privy beside the page instead of around it, so pages render without waiting for it. */
export default function PrivyBridge(props: Props) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        defaultChain: xLayer,
        supportedChains: [xLayer],
        appearance: { theme: "#141417", accentColor: "#bcff2f", logo: `${SITE_URL}/icon.svg`, landingHeader: "Sign in to Bink", walletChainType: "ethereum-only", walletList: ["detected_ethereum_wallets", "okx_wallet", "metamask", "wallet_connect_qr"] },
        loginMethods: ["email"],
        embeddedWallets: { ethereum: { createOnLogin: "users-without-wallets" } },
      }}
    >
      <Inner {...props} />
    </PrivyProvider>
  );
}

const known = (w: ConnectedWallet): Known => ({ address: w.address, client: w.walletClientType });

function Inner({ onChange, onConnect, onError }: Props) {
  const { ready: privyReady, authenticated, logout } = usePrivy();
  const { wallets, ready: walletsReady } = useWallets();
  const { exportWallet } = useExportWallet();
  const { connectOrCreateWallet } = useConnectOrCreateWallet({ onSuccess: ({ wallet }) => onConnect(known(wallet as ConnectedWallet)), onError: (e) => onError(String(e)) });

  const { connectWallet } = useConnectWallet({ onSuccess: ({ wallet }) => onConnect(known(wallet as ConnectedWallet)), onError: (e) => onError(String(e)) });

  // Privy hands out new functions on every render; the page gets stable ones that call the latest.
  const latest = useRef({ authenticated, logout, connectWallet, connectOrCreateWallet, exportWallet, wallets });
  useEffect(() => { latest.current = { authenticated, logout, connectWallet, connectOrCreateWallet, exportWallet, wallets }; });
  // The array is new on every render too, so compare what is in it.
  const list = JSON.stringify(wallets.map(known));
  useEffect(() => {
    onChange({
      ready: privyReady && walletsReady,
      wallets: JSON.parse(list),
      wallet: (address) => latest.current.wallets.find((w) => w.address === address),
      // Someone still signed in to Privy only needs their wallet picked again.
      connect: () => latest.current.connectWallet(),
      email: () => { const { authenticated, wallets: list, connectOrCreateWallet } = latest.current; const first = list.find((w) => w.walletClientType.startsWith("privy")); if (authenticated && first) onConnect(known(first)); else connectOrCreateWallet(); },
      logout: async () => { if (latest.current.authenticated) await latest.current.logout(); },
      exportKey: (address) => latest.current.exportWallet({ address }),
    });
  }, [privyReady, walletsReady, list, onChange, onConnect]);
  return null;
}
