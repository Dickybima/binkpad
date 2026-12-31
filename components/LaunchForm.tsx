"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import type { Address } from "viem";
import { launchToken } from "@/lib/actions";
import { LAUNCHPAD } from "@/lib/config";
import { launchQuotes, type QuoteToken } from "@/lib/quotes";
import { FEES } from "@/lib/launchpad";
import { shrinkLogo } from "@/lib/logoFile";
import { encodeMetadata, type SOCIAL_KEYS } from "@/lib/metadata";
import { isAddress, safeUrl } from "@/lib/format";
import { Avatar, Note, Page, PageHead } from "./ui";
import { useWallet } from "./Wallet";
import { useT } from "./Lang";

const SOCIALS: [(typeof SOCIAL_KEYS)[number], string][] = [["twitter", "X profile URL"], ["telegram", "Telegram URL"], ["website", "Website URL"]];
const TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export function LaunchForm(start: { name: string; symbol: string; okbOpen: boolean }) {
  const tr = useT();
  const { address, signIn, send } = useWallet();
  const router = useRouter();
  const [name, setName] = useState(start.name);
  const [symbol, setSymbol] = useState(start.symbol);
  const [logo, setLogo] = useState<{ url: string; file: string } | null>(null);
  const [logoError, setLogoError] = useState("");
  const [recipient, setRecipient] = useState("");
  const [fee, setFee] = useState(1);
  const quotes = launchQuotes(start.okbOpen);
  const [quote, setQuote] = useState<QuoteToken>(quotes[0]);
  const [description, setDescription] = useState("");
  const [socials, setSocials] = useState<Record<string, string>>({});
  const [firstBuy, setFirstBuy] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  async function pick(file?: File) {
    if (!file) return;
    if (!TYPES.includes(file.type)) return setLogoError("Use a PNG, JPEG, GIF or WebP image.");
    if (file.size > 5 * 1024 * 1024) return setLogoError("That image is over 5 MB.");
    setLogoError("");
    try {
      setLogo({ url: await shrinkLogo(file), file: file.name });
    } catch (e) {
      setLogoError((e as Error).message);
    }
  }

  const badLink = SOCIALS.find(([k]) => socials[k]?.trim() && !safeUrl(socials[k].trim()));
  const next = !name.trim() ? "Add a name to continue." : !symbol ? "Add a ticker to continue." : !logo ? "Add a logo to continue." : recipient && !isAddress(recipient) ? "The fee recipient is not a valid address." : badLink ? `The ${badLink[1]} must start with https://` : firstBuy && !new RegExp(`^\\d{1,9}(\\.\\d{1,${quote.decimals}})?$`).test(firstBuy) ? "The first buy is not a number." : "";
  const hint = "mt-1.5 text-xs leading-relaxed text-muted";

  async function go() {
    setBusy(true);
    setNote("Checking…");
    try {
      const links = Object.fromEntries(SOCIALS.flatMap(([k]) => { const url = safeUrl(socials[k]?.trim()); return url ? [[k, url]] : []; }));
      const token = await launchToken({
        name: name.trim(), symbol, feePct: fee, quote, wallet: address, send, say: setNote,
        metadata: encodeMetadata({ description: description.trim(), image: logo!.url, socials: links }),
        feeRecipient: (recipient || address) as Address,
        firstBuy: Number(firstBuy) > 0 ? firstBuy : "",
      });
      setNote("Launched. Opening its page…");
      router.push(`/token/${token}`);
    } catch (e) {
      setNote((e as Error).message);
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHead eyebrow="Launch" title="Launch a token">{tr("One billion supply in its own pool on X Layer, with the liquidity locked for good. Rather talk it through? Ask the")} <Link href="/chat" className="link text-fg">{tr("agent")}</Link>{tr(".")}</PageHead>
      {!LAUNCHPAD && <div className="mb-6"><Note>{tr("The launchpad contract is not live yet. You can fill in and preview a token, but nothing will be sent.")}</Note></div>}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <div className="panel grid gap-6 p-6">
          <div className="grid gap-4 sm:grid-cols-2">
            <label><span className="eyebrow">{tr("Name")}</span><input className="field mt-1.5" maxLength={32} placeholder="Binkpad" value={name} onChange={(e) => setName(e.target.value)} /></label>
            <label><span className="eyebrow">{tr("Ticker")}</span><input className="field mt-1.5" maxLength={10} placeholder="BINK" value={symbol} onChange={(e) => setSymbol(e.target.value.replace(/[^a-z0-9]/gi, "").toUpperCase())} /></label>
          </div>
          <div>
            <span className="eyebrow">{tr("Logo")}</span>
            <div className="mt-1.5 flex items-center gap-4">
              <label className="grid size-24 shrink-0 cursor-pointer place-items-center overflow-hidden rounded-md border border-dashed border-line bg-panel2 text-xs text-muted focus-within:border-accent hover:border-muted">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {logo ? <img src={logo.url} alt={tr("Chosen logo")} className="size-full object-cover" /> : tr("Choose")}
                <input type="file" aria-label={tr("Logo image")} accept={TYPES.join(",")} className="sr-only" onChange={(e) => pick(e.target.files?.[0])} />
              </label>
              <div className="min-w-0"><p className="truncate font-mono text-xs">{logo?.file ?? tr("No file chosen")}</p><p className={hint}>{tr("PNG, JPEG, GIF or WebP up to 5 MB. Bink shrinks it to a small square and stores it on chain.")}</p>{logoError && <p role="alert" className="mt-1 text-xs text-down">{tr(logoError)}</p>}</div>
            </div>
          </div>
          <label><span className="eyebrow">{tr("Description")}</span><textarea className="field mt-1.5 min-h-20" rows={3} maxLength={500} placeholder={tr("What's the story?")} value={description} onChange={(e) => setDescription(e.target.value)} /></label>
          <details open className="rounded-md border border-line p-4"><summary className="text-sm font-semibold">{tr("Socials (optional)")}</summary><div className="mt-4 grid gap-3 sm:grid-cols-3">{SOCIALS.map(([k, s]) => <input key={k} className="field" type="url" maxLength={200} aria-label={tr(s)} placeholder={tr(s)} value={socials[k] ?? ""} onChange={(e) => setSocials({ ...socials, [k]: e.target.value })} />)}</div></details>
          <fieldset>
            <legend className="eyebrow">{tr("Paired with")}</legend>
            <div className="mt-1.5 grid grid-cols-4 gap-1 rounded-md bg-panel2 p-1">{quotes.map((q) => <button type="button" key={q.symbol} aria-pressed={quote === q} onClick={() => { setQuote(q); setFirstBuy(""); }} className={`rounded-[3px] py-1.5 text-sm font-semibold ${quote === q ? "bg-bg" : "text-muted hover:text-fg"}`}>{q.symbol}</button>)}</div>
            <p className={hint}>{tr(`Buyers pay in ${quote.symbol}, and your fees arrive in ${quote.symbol}. The pair cannot change after launch.`)}</p>
          </fieldset>
          <details open className="rounded-md border border-line p-4">
            <summary className="text-sm font-semibold">{tr("Fees")}</summary>
            <label className="mt-4 block"><span className="eyebrow">{tr("Fee recipient")}</span><input className="field mt-1.5 font-mono" placeholder={address || "0x…"} value={recipient} onChange={(e) => setRecipient(e.target.value.trim())} /></label>
            <p className={hint}>{tr(`Gets 80% of the fee on each trade, always in ${quote.symbol}. Bink keeps 20%. Leave empty to use your own wallet.`)}</p>
            <fieldset className="mt-5"><legend className="eyebrow">{tr("Trading fee")}</legend><div className="mt-1.5 grid grid-cols-5 gap-1 rounded-md bg-panel2 p-1">{FEES.map((f) => <button type="button" key={f} aria-pressed={fee === f} onClick={() => setFee(f)} className={`rounded-[3px] py-1.5 text-sm font-semibold ${fee === f ? "bg-bg" : "text-muted hover:text-fg"}`}>{f}%</button>)}</div></fieldset>
            <p className={hint}>{tr("Taken from every buy and sell. It is set at launch and never changes.")}</p>
          </details>
        </div>
        <div className="grid gap-4">
          <section className="panel p-5">
            <h2 className="eyebrow font-normal!">{tr("Preview")}</h2>
            <div className="mt-2 flex items-center gap-3"><Avatar symbol={symbol || "?"} image={logo?.url} size={56} /><div className="min-w-0"><p className="truncate font-semibold">{name || tr("Token name")}</p><p className="text-sm text-muted">${symbol || "TICKER"}</p></div></div>
            <p className="mt-4 flex justify-between text-xs text-muted"><span>{tr(`${fee}% fee`)}</span><span>{tr(`Opens at about ${quote.opens}`)}</span></p>
          </section>
          <section className="panel p-5">
            <label><span className="eyebrow">{tr(`First buy (${quote.symbol}, optional)`)}</span><input className="field mt-1.5" inputMode="decimal" placeholder="0" value={firstBuy} onChange={(e) => setFirstBuy(e.target.value.replace(",", ".").trim())} /></label>
            <p className={hint}>{tr("Included in the launch itself, ahead of other buyers.")}{quote.symbol !== "OKB" && ` ${tr("Needs one approval first.")}`}{quote.symbol === "WOKB" && ` ${tr("Missing WOKB is wrapped from your OKB.")}`}</p>
            <p className="mt-4 flex justify-between border-t border-line pt-4 text-sm"><span className="text-muted">{tr("Launch cost")}</span><b>{tr("Free, only gas")}</b></p>
            {address ? <button onClick={go} disabled={busy || Boolean(next) || !LAUNCHPAD} className="btn btn-main mt-5 w-full">{tr(!LAUNCHPAD ? "Launchpad not live yet" : busy ? "Launching…" : "Launch token")}</button> : <button onClick={signIn} className="btn btn-main mt-5 w-full">{tr("Sign in")}</button>}
            <p className={hint} aria-live="polite">{tr(next || note || "Launching is final: the name, logo, links and fee cannot be edited later.")}</p>
          </section>
        </div>
      </div>
    </Page>
  );
}
