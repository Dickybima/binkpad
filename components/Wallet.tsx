"use client";
import { Mail, Wallet, X } from "lucide-react";
import dynamic from "next/dynamic";
import { numberToHex } from "viem";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Receipt, Send } from "@/lib/actions";
import { CHAIN } from "@/lib/config";
import { ethCall, rpc } from "@/lib/rpc";
import type { Known, Session } from "./PrivyBridge";
import { useLang, useT } from "./Lang";

type Provider = { request(args: { method: string; params?: unknown[] }): Promise<unknown> };
type Ctx = {
  address: string;
  /** Set when Privy made the wallet for someone who signed in by email. Opens Privy's key export. */
  exportKey: (() => Promise<void>) | null;
  signIn: () => void;
  signOut: () => void;
  send: Send;
};

const WalletContext = createContext<Ctx>({ address: "", exportKey: null, signIn: () => {}, signOut: () => {}, send: () => Promise.reject(new Error("Sign in first.")) });
export const useWallet = () => useContext(WalletContext);

const PrivyBridge = dynamic(() => import("./PrivyBridge"), { ssr: false });

/** Which wallet to show as signed in: Privy keeps every connected one, and cannot make all of them forget us. */
const REMEMBER = "bink.signin";
function remembered(): Known | null {
  try {
    const saved = JSON.parse(localStorage.getItem(REMEMBER) ?? "null");
    return typeof saved?.address === "string" ? saved : null;
  } catch {
    return null;
  }
}
const code = (e: unknown) => (e as { code?: number; data?: { originalError?: { code?: number } } })?.data?.originalError?.code ?? (e as { code?: number })?.code;

async function ensureChain(p: Provider) {
  const chainId = numberToHex(CHAIN.id);
  if (Number(await p.request({ method: "eth_chainId" })) === CHAIN.id) return;
  try {
    await p.request({ method: "wallet_switchEthereumChain", params: [{ chainId }] });
  } catch (e) {
    if (code(e) !== 4902) throw e;
    await p.request({ method: "wallet_addEthereumChain", params: [{ chainId, chainName: CHAIN.name, rpcUrls: [CHAIN.rpc], nativeCurrency: { name: CHAIN.gas, symbol: CHAIN.gas, decimals: 18 }, blockExplorerUrls: [CHAIN.explorer] }] });
  }
  if (Number(await p.request({ method: "eth_chainId" })) !== CHAIN.id) throw new Error(`Switch your wallet to ${CHAIN.name} and try again.`);
}

async function waitFor(hash: `0x${string}`): Promise<Receipt> {
  for (let i = 0; i < 90; i++) {
    const { result } = await rpc("eth_getTransactionReceipt", [hash]).catch(() => ({ result: null }));
    const r = result as { status: string; logs: Receipt["logs"] } | null;
    if (r) {
      if (r.status !== "0x1") throw new Error("The transaction failed on chain. Only the network fee was spent.");
      return { hash, logs: r.logs };
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
  throw new Error(`Still waiting for ${hash.slice(0, 10)}… to confirm. Check your wallet before trying again.`);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const tr = useT();
  const lang = useLang();
  const [session, setSession] = useState<Session | null>(null);
  const [chosen, setKnown] = useState<Known | null>(null);
  const [load, setLoad] = useState(false);
  const [slow, setSlow] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);

  // Privy is a large download. Returning visitors need it at once, everyone else after the page has settled.
  useEffect(() => {
    const saved = remembered();
    const timer = setTimeout(() => { setKnown(saved); setLoad(true); }, saved ? 0 : 1500);
    return () => clearTimeout(timer);
  }, []);

  const ready = Boolean(session?.ready);
  useEffect(() => {
    if (!load || ready) return;
    const timer = setTimeout(() => setSlow(true), 15_000);
    return () => clearTimeout(timer);
  }, [load, ready]);

  const choose = useCallback((next: Known | null) => {
    setKnown(next);
    if (next) localStorage.setItem(REMEMBER, JSON.stringify(next));
    else localStorage.removeItem(REMEMBER);
  }, []);

  // An exact match first, then the same wallet app after its owner switched accounts.
  const wallet = (chosen && session?.wallets.find((w) => w.address === chosen.address)) || (chosen && session?.wallets.find((w) => w.client === chosen.client)) || null;
  // Until Privy has loaded, trust the wallet this browser used last, so a reload does not look like a sign out.
  const address = wallet?.address ?? (!ready && chosen ? chosen.address : "");
  const live = useRef(session);
  useEffect(() => { live.current = session; }, [session]);

  const signIn = useCallback(() => { setLoad(true); dialog.current?.showModal(); }, []);
  // Privy's own window opens on top, so ours closes first.
  const via = (how: "connect" | "email") => { dialog.current?.close(); session?.[how](); };

  const onConnect = useCallback((w: Known) => choose(w), [choose]);
  const onError = useCallback((reason: string) => { if (!/exited/i.test(reason)) console.warn("Sign in did not finish:", reason); }, []);
  const signOut = useCallback(() => {
    choose(null);
    session?.wallet(address)?.disconnect();
    session?.logout().catch(() => {});
  }, [choose, session, address]);
  const embedded = wallet?.client === "privy" || wallet?.client === "privy-v2";
  const exportKey = embedded && session ? () => session.exportKey(address) : null;

  const send: Send = useCallback(async (tx) => {
    if (!address) throw new Error("Sign in first.");
    for (let i = 0; i < 75 && !live.current?.ready; i++) await new Promise((done) => setTimeout(done, 200));
    if (!live.current?.ready) throw new Error("Sign in did not load. Turn off any ad blocker for this site, then reload the page.");
    const wallet = live.current.wallet(address);
    if (!wallet) throw new Error("Sign in first.");
    try {
      const provider = (await wallet.getEthereumProvider()) as Provider;
      await ensureChain(provider);
      // Dry run first, so a transaction that would fail never reaches the wallet prompt.
      const dry = await ethCall({ ...tx, from: address });
      if (!dry.ok) throw new Error(/funds/i.test(dry.message) ? `Not enough ${CHAIN.gas} in this wallet.` : "This would fail on chain, so nothing was sent. The price may have moved; try again.");
      const hash = await provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: tx.to, data: tx.data, value: numberToHex(tx.value ?? 0n) }] });
      return await waitFor(hash as `0x${string}`);
    } catch (e) {
      if (code(e) === 4001 || /user (rejected|exited|denied)/i.test((e as Error)?.message ?? "")) throw new Error("You declined the request. Nothing was sent.");
      throw e instanceof Error ? e : new Error((e as { message?: string })?.message || "The wallet refused the request.");
    }
  }, [address]);

  return (
    <WalletContext value={{ address, exportKey, signIn, signOut, send }}>
      {children}
      <dialog ref={dialog} aria-labelledby="signin-title" onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()} className="panel raised m-auto w-[min(92vw,24rem)] p-0 text-fg backdrop:bg-black/70">
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 id="signin-title" className="text-xl">{tr("Sign in to Bink")}</h2>
            <button onClick={() => dialog.current?.close()} aria-label={tr("Close")} className="text-muted hover:text-fg"><X size={18} /></button>
          </div>
          <div className="mt-5 grid gap-3">
            <button disabled={!ready} onClick={() => via("connect")} className="btn btn-main py-3!"><Wallet size={17} />{tr("Connect a wallet")}</button>
            <button disabled={!ready} onClick={() => via("email")} className="btn btn-line py-3!"><Mail size={17} />{tr("Continue with email")}</button>
          </div>
          <p className="mt-4 text-xs leading-relaxed text-muted">{tr(ready ? "No wallet yet? Email makes one for you. You approve every transaction, and Bink never asks for a seed phrase." : slow ? "Sign in did not load. Turn off any ad blocker for this site, then reload the page." : "Loading sign in…")}</p>
        </div>
      </dialog>
      {load && <PrivyBridge lang={lang} onChange={setSession} onConnect={onConnect} onError={onError} />}
    </WalletContext>
  );
}
