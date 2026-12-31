"use client";
import { Bot, ChartCandlestick, ChartColumn, ChevronDown, Coins, FileText, Gem, KeyRound, LifeBuoy, LogOut, Menu, MessageSquare, Plus, Rocket, Search, Shield, Sparkles, SquareTerminal, Trophy, Wallet, X, BookOpen, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { SUPPORT_URL, X_URL } from "@/lib/config";
import { short } from "@/lib/format";
import { Logo } from "./Logo";
import { useWallet } from "./Wallet";

type Item = { href: string; label: string; icon: LucideIcon; club?: boolean };
const NAV: { title: string; items: Item[] }[] = [
  { title: "Agent", items: [
    { href: "/chat", label: "Chat", icon: MessageSquare },
    { href: "/portfolio", label: "Wallet", icon: Wallet },
    { href: "/autopilot", label: "Autopilot", icon: Bot },
    { href: "/trade", label: "Trade", icon: ChartCandlestick },
  ] },
  { title: "Explore", items: [
    { href: "/launches", label: "Discover tokens", icon: Search },
    { href: "/launch", label: "Launch a token", icon: Rocket, club: true },
    { href: "/leaderboard", label: "Leaderboard", icon: Trophy },
    { href: "/metrics", label: "Metrics", icon: ChartColumn },
    { href: "/fees", label: "Creator fees", icon: Coins },
  ] },
  { title: "Build", items: [
    { href: "/llm", label: "LLM Gateway", icon: Sparkles },
    { href: "/api-keys", label: "API Keys", icon: KeyRound },
    { href: "/docs#api", label: "Market API", icon: SquareTerminal },
  ] },
  { title: "Platform", items: [
    { href: "/club", label: "Club", icon: Gem },
    ...(X_URL ? [{ href: X_URL, label: "Bink on X", icon: X }] : []),
  ] },
  { title: "Resources", items: [
    { href: "/docs", label: "Docs", icon: BookOpen },
    ...(SUPPORT_URL ? [{ href: SUPPORT_URL, label: "Contact support", icon: LifeBuoy }] : []),
    { href: "/terms", label: "Terms of Service", icon: FileText },
    { href: "/privacy", label: "Privacy Policy", icon: Shield },
  ] },
];

function title(path: string) {
  if (path === "/") return "Home";
  if (path.startsWith("/token/")) return "Token";
  return NAV.flatMap((g) => g.items).find((i) => i.href === path)?.label ?? "Bink";
}

export function Shell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [open, setOpen] = useState(false);
  const { address, signIn, signOut } = useWallet();

  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <>
      <a href="#main" className="btn btn-main fixed left-3 top-3 z-50 -translate-y-24! focus:translate-y-0!">Skip to content</a>

      <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-bg px-4 lg:hidden">
        <button onClick={() => setOpen(true)} aria-label="Open menu" aria-expanded={open} className="grid size-9 place-items-center rounded-md border border-line bg-panel"><Menu size={17} /></button>
        <span className="font-display text-lg font-bold">{title(path)}</span>
        <Link href="/launch" aria-label="Launch a token" className="ml-auto grid h-7 w-10 place-items-center rounded-sm bg-acid text-bg shadow-[3px_3px_0_#000]"><Rocket size={15} /></Link>
      </header>

      {open && <button aria-label="Close menu" onClick={() => setOpen(false)} className="fixed inset-0 z-30 bg-black/60 lg:hidden" />}

      <aside className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-panel transition-[translate,visibility] duration-200 lg:visible lg:translate-x-0 ${open ? "visible translate-x-0" : "invisible -translate-x-full"}`}>
        <div className="flex h-16 shrink-0 items-center border-b border-line px-5">
          <Link href="/" className="flex items-center gap-3 font-display text-xl font-bold"><Logo size={24} /> Bink</Link>
          <button onClick={() => setOpen(false)} aria-label="Close menu" className="ml-auto text-muted lg:hidden"><X size={18} /></button>
        </div>
        <nav aria-label="Main" className="flex-1 overflow-y-auto px-3 py-3 [scrollbar-width:none]">
          <Link href="/chat" className="mb-3 flex items-center gap-2 rounded-md border border-line bg-panel2 px-3 py-2.5 text-sm font-semibold hover:border-muted"><Plus size={16} /> Start a chat</Link>
          {NAV.map((group) => (
            <details key={group.title} open className="group mb-4">
              <summary className="flex list-none items-center justify-between px-3 py-2 font-mono text-xs uppercase tracking-[0.12em] text-muted [&::-webkit-details-marker]:hidden">
                {group.title}<ChevronDown size={14} className="transition-transform group-not-open:-rotate-90" />
              </summary>
              <div className="grid gap-0.5">
                {group.items.map(({ href, label, icon: Icon, club }) => {
                  const active = path === href;
                  const external = href.startsWith("http");
                  return (
                    <Link key={href} href={href} aria-current={active ? "page" : undefined} {...(external ? { target: "_blank", rel: "noreferrer" } : {})}
                      className={`flex h-9 items-center gap-3 rounded-md border-l-2 px-2.5 text-[0.9rem] ${active ? "border-acid bg-panel2" : "border-transparent text-fg/80 hover:bg-panel2 hover:text-fg"}`}>
                      <Icon size={17} strokeWidth={1.75} className={active ? "text-acid" : ""} />{label}
                      {club && <span className="ml-auto rounded-[3px] bg-acid px-1.5 py-0.5 font-mono text-[0.62rem] font-bold tracking-wider text-bg">CLUB</span>}
                    </Link>
                  );
                })}
              </div>
            </details>
          ))}
        </nav>
        <div className="shrink-0 border-t border-line p-3">
          {address ? (
            <div className="flex items-center gap-2">
              <Link href="/portfolio" className="btn btn-line flex-1 font-mono text-xs!" title={address}>{short(address)}</Link>
              <button onClick={signOut} aria-label="Sign out" className="btn btn-line px-3!"><LogOut size={16} /></button>
            </div>
          ) : (
            <button onClick={signIn} className="btn btn-main w-full">Sign in</button>
          )}
        </div>
      </aside>

      <main id="main" className="lg:pl-64">{children}</main>
    </>
  );
}
