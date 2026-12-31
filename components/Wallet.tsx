"use client";
import { X } from "lucide-react";
import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

type Provider = {
  request(args: { method: string; params?: unknown[] }): Promise<unknown>;
  on?(event: string, fn: (accounts: string[]) => void): void;
  removeListener?(event: string, fn: (accounts: string[]) => void): void;
};
type Found = { id: string; name: string; icon: string; provider: Provider };
type Ctx = { address: string; signIn: () => void; signOut: () => void };

const WalletContext = createContext<Ctx>({ address: "", signIn: () => {}, signOut: () => {} });
export const useWallet = () => useContext(WalletContext);

const REMEMBER = "bink.wallet";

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
    <WalletContext value={{ address, signIn, signOut }}>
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
          <p className="mt-2 text-sm text-muted">Bink only reads your address and public balances. It never asks for a seed phrase.</p>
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
