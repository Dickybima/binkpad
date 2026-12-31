"use client";
import { PrivyProvider, useConnectOrCreateWallet, useConnectWallet, useExportWallet, usePrivy, useWallets, type ConnectedWallet } from "@privy-io/react-auth";
import { useEffect, useRef } from "react";
import { defineChain } from "viem";
import type { Lang } from "@/lib/i18n";
import { CHAIN, PRIVY_APP_ID, SITE_URL } from "@/lib/config";

const xLayer = defineChain({
  id: CHAIN.id,
  name: CHAIN.name,
  nativeCurrency: { name: CHAIN.gas, symbol: CHAIN.gas, decimals: 18 },
  rpcUrls: { default: { http: [CHAIN.rpc] } },
  blockExplorers: { default: { name: "OKX Explorer", url: CHAIN.explorer } },
});

/** Privy's own wallet window. Its email window has no translations to override. */
const ZH = {
  "connectWallet.connectToAccount": "将钱包连接到你的 {appName} 账户", "connectWallet.connectYourWallet": "连接钱包", "connectWallet.copyLink": "复制链接", "connectWallet.goToWallet": "请前往 {walletName} 继续",
  "connectWallet.installAndConnect": "要连接 {walletName}，请先安装并打开应用，然后按提示确认连接。", "connectWallet.lastUsed": "上次使用", "connectWallet.noWalletsFound": "没有找到钱包，请换个关键词。", "connectWallet.openInApp": "在应用中打开",
  "connectWallet.openOrInstall": "打开或安装 {walletName}", "connectWallet.retry": "重试", "connectWallet.scanToConnect": "扫码连接 {walletName}", "connectWallet.searchPlaceholder": "搜索 {count} 个钱包", "connectWallet.selectNetwork": "选择网络", "connectWallet.selectYourWallet": "选择你的钱包",
  "connectWallet.tryConnectingAgain": "请重新尝试连接。", "connectWallet.waitingForWallet": "正在等待 {walletName}",
  "connectionStatus.checkOtherWindows": "没看到钱包？请检查其他浏览器窗口。", "connectionStatus.connectOneWallet": "为获得最佳体验，请每次只连接一个钱包。", "connectionStatus.connecting": "正在连接", "connectionStatus.or": "或", "connectionStatus.stillHere": "还在吗？",
  "connectionStatus.successfullyConnected": "已成功连接 {walletName}", "connectionStatus.tryConnectingAgain": "重新连接", "connectionStatus.useDifferentLink": "使用其他链接",
};

/** What the page needs to know about a wallet. The live object stays here, because Privy replaces it often. */
export type Known = { address: string; client: string };
export type Session = { ready: boolean; wallets: Known[]; wallet: (address: string) => ConnectedWallet | undefined; connect: () => void; email: () => void; logout: () => Promise<void>; exportKey: (address: string) => Promise<void> };
type Props = { lang: Lang; onChange: (s: Session) => void; onConnect: (w: Known) => void; onError: (code: string) => void };

/** Runs Privy beside the page instead of around it, so pages render without waiting for it. */
export default function PrivyBridge(props: Props) {
  return (
    <PrivyProvider
      appId={PRIVY_APP_ID}
      config={{
        defaultChain: xLayer,
        supportedChains: [xLayer],
        appearance: { theme: "#141417", accentColor: "#bcff2f", logo: `${SITE_URL}/icon.svg`, landingHeader: props.lang === "zh" ? "登录 Bink" : "Sign in to Bink", walletChainType: "ethereum-only", walletList: ["detected_ethereum_wallets", "okx_wallet", "metamask", "wallet_connect_qr"] },
        ...(props.lang === "zh" ? { intl: { defaultCountry: "US" as const, textLocalization: ZH } } : {}),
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
