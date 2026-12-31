"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { isAddress } from "@/lib/format";
import { Avatar, Note, Page, PageHead, Progress } from "./ui";
import { useWallet } from "./Wallet";

const SOCIALS = ["X profile URL", "Telegram URL", "Website", "Discord", "Farcaster"];
const TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export function LaunchForm(start: { name: string; symbol: string }) {
  const { address, signIn } = useWallet();
  const [name, setName] = useState(start.name);
  const [symbol, setSymbol] = useState(start.symbol);
  const [logo, setLogo] = useState<{ url: string; file: string } | null>(null);
  const [logoError, setLogoError] = useState("");
  const [recipient, setRecipient] = useState("");
  const [fee, setFee] = useState(1);

  useEffect(() => () => { if (logo) URL.revokeObjectURL(logo.url); }, [logo]);

  function pick(file?: File) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setLogoError("Use a PNG, JPEG, GIF or WebP image.");
    if (file.size > 5 * 1024 * 1024) return setLogoError("That image is over 5 MB.");
    setLogoError("");
    setLogo({ url: URL.createObjectURL(file), file: file.name });
  }

  const next = !name.trim() ? "Add a name to continue." : !symbol ? "Add a ticker to continue." : !logo ? "Add a logo to continue." : recipient && !isAddress(recipient) ? "The fee recipient is not a valid address." : "";
  const hint = "mt-1.5 text-xs leading-relaxed text-muted";

  return (
    <Page>
      <PageHead eyebrow="Launch" title="Launch a token">One billion supply in a dedicated Uniswap v4 pool, with launch liquidity locked. Rather talk it through? Ask the <Link href="/chat" className="link text-fg">agent</Link>.</PageHead>
      <div className="mb-6"><Note>Launching from Bink is not open yet. You can plan a token and preview it here; nothing is uploaded, saved or sent to the chain.</Note></div>
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="panel grid gap-6 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="eyebrow">Name</span><input className="field mt-1.5" maxLength={32} placeholder="Moon Cat" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label><span className="eyebrow">Ticker</span><input className="field mt-1.5" maxLength={10} placeholder="MCAT" value={symbol} onChange={(e) => setSymbol(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} /></label>
          </div>
          <div>
            <span className="eyebrow">Logo</span>
            <div className="mt-1.5 flex items-center gap-4">
              <label className="grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-line bg-panel2 text-xs text-muted focus-within:border-accent hover:border-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {logo ? <img src={logo.url} alt="Chosen logo" className="size-full object-cover" /> : "Choose"}
                <input type="file" aria-label="Logo image" accept={TYPES.join(",")} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              <div className="min-w-0"><p className="truncate font-mono text-xs">{logo?.file ?? "No file chosen"}</p><p className={hint}>PNG, JPEG, GIF or WebP up to 5 MB.</p>{logoError && <p role="alert" className="mt-1 text-xs text-down">{logoError}</p>}</div>
            </div>
          </div>
          <label><span className="eyebrow">Description</span><textarea className="field mt-1.5 min-h-20" rows={3} maxLength={500} placeholder="What's the story?" /></label>
          <details open className="rounded-md border border-line p-4"><summary className="text-sm font-semibold">Socials (optional)</summary><div className="mt-4 grid gap-3 sm:grid-cols-2">{SOCIALS.map((s) => <input key={s} className="field" aria-label={s} placeholder={s} />)}</div></details>
          <details open className="rounded-md border border-line p-4">
            <summary className="text-sm font-semibold">Fees</summary>
            <label className="mt-4 block"><span className="eyebrow">Fee recipient</span><input className="field mt-1.5 font-mono" placeholder={address || "0x…"} value={recipient} onChange={(e) => setRecipient(e.target.value.trim())} /></label>
            <p className={hint}>Gets the creator share of each trade. Leave empty to use your own wallet.</p>
            <fieldset className="mt-5"><legend className="eyebrow">Trading fee</legend><div className="mt-1.5 grid grid-cols-5 gap-1 rounded-md bg-panel2 p-1">{[1, 2, 3, 5, 10].map((f) => <button type="button" key={f} aria-pressed={fee === f} onClick={() => setFee(f)} className={`rounded-[3px] py-1.5 text-sm font-semibold ${fee === f ? "bg-bg" : "text-muted hover:text-fg"}`}>{f}%</button>)}</div></fieldset>
            <p className={hint}>Taken from every buy and sell. It is set at launch and can only go down.</p>
            <label className="mt-5 block"><span className="eyebrow">Anti-snipe</span><select className="field mt-1.5">{["Off", "5 seconds", "10 seconds", "30 seconds", "1 minute", "5 minutes", "15 minutes", "30 minutes"].map((o) => <option key={o}>{o}</option>)}</select></label>
            <p className={hint}>Early buys pay a steep fee that falls to the normal rate over this window.</p>
          </details>
        </div>
        <div className="grid gap-4">
          <section className="panel p-5">
            <h2 className="eyebrow font-normal!">Preview</h2>
            <div className="mt-2 flex items-center gap-3"><Avatar symbol={symbol || "?"} image={logo?.url} size={56} /><div className="min-w-0"><p className="truncate font-semibold">{name || "Token name"}</p><p className="text-sm text-muted">${symbol || "TICKER"}</p></div></div>
            <div className="mt-4"><Progress value={0} /></div>
            <p className="mt-2 flex justify-between text-xs text-muted"><span>{fee}% fee</span><span>0% to graduation</span></p>
          </section>
          <section className="panel p-5">
            <label><span className="eyebrow">First buy (HYPE, optional)</span><input className="field mt-1.5" inputMode="decimal" placeholder="1" /></label>
            <p className={hint}>Included in the launch itself, ahead of other buyers.</p>
            {address ? <button disabled className="btn btn-main mt-5 w-full">Launch is not open yet</button> : <button onClick={signIn} className="btn btn-main mt-5 w-full">Sign in</button>}
            <p className={hint} aria-live="polite">{next || "Everything needed is filled in."}</p>
          </section>
        </div>
      </div>
    </Page>
  );
}
