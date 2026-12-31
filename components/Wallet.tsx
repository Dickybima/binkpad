"use client";
import { X } from "lucide-react";
import { numberToHex } from "viem";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import type { Receipt, Send } from "@/lib/actions";
import { CHAIN } from "@/lib/config";
import { ethCall, rpc } from "@/lib/rpc";

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, fn: (accounts: string[]) => void): void;
  removeListener?(event: string, fn: (accounts: string[]) => void): void;
};
type Found = { id: string; name: string; icon: string; provider: Provider };
type Ctx = { address: string; signIn: () => void; signOut: () => void; send: Send };

const WalletContext = createContext<Ctx>({ address: "", signIn: () => {}, signOut: () => {}, send: () => Promise.reject(new Error("Sign in first.")) });
export const useWallet = () => useContext(WalletContext);

const REMEMBER = "bink.wallet";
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
    const r = result as { status: string; logs: Receipt["logs"]; contractAddress: string | null } | null;
    if (r) {
      if (r.status !== "0x1") throw new Error("The transaction failed on chain. Only the network fee was spent.");
      return { hash, logs: r.logs, contractAddress: r.contractAddress };
    }
    await new Promise((done) => setTimeout(done, 1000));
  }
  throw new Error(`Still waiting for ${hash.slice(0, 10)}… to confirm. Check your wallet before trying again.`);
}

export function WalletProvider({ children }: { children: React.ReactNode }) {
  const [found, setFound] = useState<Found[]>([]);
  const [active, setActive] = useState<Found | null>(null);
  const [address, setAddress] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);

  // EIP-6963: each installed wallet announces itself, so several can coexist.
  useEffect(() => {
    const add = (w: Found) => setFound((list) => (list.some((x) => x.id === w.id) ? list : [...list, w]));
    const onAnnounce = (e: Event) => {
      const { info, provider } = (e as CustomEvent).detail ?? {};
      if (info?.rdns && provider) add({ id: info.rdns, name: info.name, icon: info.icon, provider });
    };
    window.addEventListener("eip6963:announceProvider", onAnnounce);
    window.dispatchEvent(new Event("eip6963:requestProvider"));
    const legacy = setTimeout(() => {
      const injected = (window as unknown as { ethereum?: Provider }).ethereum;
      if (injected) setFound((list) => (list.length ? list : [{ id: "injected", name: "Browser wallet", icon: "", provider: injected }]));
    }, 400);
    return () => {
      clearTimeout(legacy);
      window.removeEventListener("eip6963:announceProvider", onAnnounce);
    };
  }, []);

  // Restore an earlier session silently. eth_accounts never opens a prompt.
  useEffect(() => {
    if (active) return;
    const saved = found.find((w) => w.id === localStorage.getItem(REMEMBER));
    if (!saved) return;
    saved.provider.request({ method: "eth_accounts" }).then(
      (a) => {
        const first = (a as string[])[0];
        if (first) {
          setActive(saved);
          setAddress(first);
        }
      },
      () => {},
    );
  }, [found, active]);

  const signOut = useCallback(() => {
    localStorage.removeItem(REMEMBER);
    setActive(null);
    setAddress("");
  }, []);

  useEffect(() => {
    if (!active?.provider.on) return;
    const onAccounts = (a: string[]) => (a[0] ? setAddress(a[0]) : signOut());
    active.provider.on("accountsChanged", onAccounts);
    return () => active.provider.removeListener?.("accountsChanged", onAccounts);
  }, [active, signOut]);

  const signIn = useCallback(() => {
    setError("");
    dialog.current?.showModal();
  }, []);

  const send: Send = useCallback(async (tx) => {
    if (!active || !address) throw new Error("Sign in first.");
    try {
      await ensureChain(active.provider);
      // Dry run first, so a transaction that would fail never reaches the wallet prompt.
      const dry = await ethCall({ ...tx, from: address });
      if (!dry.ok) throw new Error(/funds/i.test(dry.message) ? `Not enough ${CHAIN.gas} in this wallet.` : "This would fail on chain, so nothing was sent. The price may have moved; try again.");
      const hash = await active.provider.request({ method: "eth_sendTransaction", params: [{ from: address, to: tx.to, data: tx.data, value: numberToHex(tx.value ?? 0n) }] });
      return await waitFor(hash as `0x${string}`);
    } catch (e) {
      if (code(e) === 4001) throw new Error("You declined the request. Nothing was sent.");
      throw e instanceof Error ? e : new Error((e as { message?: string })?.message || "The wallet refused the request.");
    }
  }, [active, address]);

  async function connect(w: Found) {
    setBusy(w.id);
    setError("");
    try {
      const [first] = (await w.provider.request({ method: "eth_requestAccounts" })) as string[];
      if (!first) throw new Error();
      localStorage.setItem(REMEMBER, w.id);
      setActive(w);
      setAddress(first);
      dialog.current?.close();
    } catch {
      setError(`${w.name} did not share an account. Open the wallet and try again.`);
    } finally {
      setBusy("");
    }
  }

  return (
    <WalletContext value={{ address, signIn, signOut, send }}>
      {children}
      <dialog
        ref={dialog}
        aria-labelledby="signin-title"
        onClick={(e) => e.target === e.currentTarget && e.currentTarget.close()}
        className="panel raised m-auto w-[min(92vw,24rem)] p-0 text-fg backdrop:bg-black/70"
      >
        <div className="p-6">
          <div className="flex items-center justify-between">
            <h2 id="signin-title" className="text-xl">Sign in to Bink</h2>
            <button onClick={() => dialog.current?.close()} aria-label="Close" className="text-muted hover:text-fg"><X size={18} /></button>
          </div>
          <p className="mt-2 text-sm text-muted">Signing in shares your address only. Every transaction needs your approval in the wallet, and Bink never asks for a seed phrase.</p>
          <div className="mt-5 grid gap-2">
            {found.map((w) => (
              <button key={w.id} onClick={() => connect(w)} disabled={Boolean(busy)} className="btn btn-line justify-start! py-3!">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {w.icon.startsWith("data:image/") && <img src={w.icon} alt="" width={22} height={22} />}
                {busy === w.id ? "Check your wallet…" : w.name}
              </button>
            ))}
            {!found.length && (
              <p className="rounded-md border border-line bg-panel2 p-4 text-sm text-muted">
                No wallet found in this browser. Install one such as MetaMask or Rabby, then reload. On a phone, open Bink inside your wallet app&apos;s browser.
              </p>
            )}
          </div>
          {error && <p role="alert" className="mt-4 text-sm text-down">{error}</p>}
        </div>
      </dialog>
    </WalletContext>
  );
}
