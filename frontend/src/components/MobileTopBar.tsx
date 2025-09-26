"use client";

import Link from "next/link";
import { useState } from "react";
import { usePathname } from "next/navigation";
import RightRail from "@/components/rightRail";
import type { Account } from "@/lib/accountUtils";

const links = [
  { href: "/", label: "Dashboard" },
  { href: "/accounts", label: "Účty" },
  { href: "/transactions", label: "Transakce" },
  { href: "/budget", label: "Rozpočet" },
  { href: "/investments", label: "Investice" },
  { href: "/settings", label: "Nastavení" },
];

export default function MobileTopBar({ accounts, initialTradingTotalCZK, initialT212 }: { accounts: Account[]; initialTradingTotalCZK?: number; initialT212?: { positions: Array<{ ticker: string; quantity: number; price: number; currency: string }>; cash: { amount: number; currency: string } | null } }) {
  const [open, setOpen] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const pathname = usePathname();
  return (
    <div className="md:hidden">
      <div className="glass rounded-full px-3 py-2 flex items-center justify-between">
        <div className="font-semibold tracking-tight">💰 Budget</div>
        <div className="flex items-center gap-2">
          <button aria-label="Overview" className="icon-ghost">▦</button>
          <button aria-label="Share" className="icon-ghost">⤴</button>
          <button aria-label="Settings" className="icon-ghost">⚙</button>
          <button
            aria-label="Menu"
            onClick={() => setOpen((v) => !v)}
            className="icon-ghost"
          >
            ☰
          </button>
          <button
            aria-label="Pravý panel"
            onClick={() => setDrawer(true)}
            className="icon-ghost"
          >
            ⓘ
          </button>
        </div>
      </div>
      {open && (
        <nav className="mt-2 glass rounded-xl p-2">
          {links.map((l) => {
            const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href));
            return (
              <Link
                key={l.href}
                href={l.href}
                className={`block px-3 py-2 rounded-lg text-sm ${active ? "glass" : "hover:bg-black/5"}`}
                onClick={() => setOpen(false)}
              >
                {l.label}
              </Link>
            );
          })}
        </nav>
      )}
      {drawer && (
        <div className="fixed inset-0 z-50">
          <div className="absolute inset-0 bg-black/40" onClick={() => setDrawer(false)} />
          <div className="absolute top-0 right-0 h-full w-[88%] max-w-[380px] bg-white shadow-2xl p-3 overflow-y-auto">
            <div className="flex items-center justify-between mb-2">
              <div className="font-semibold">Panel</div>
              <button className="px-2 py-1 text-sm rounded hover:bg-black/5" onClick={()=> setDrawer(false)}>Zavřít</button>
            </div>
            <RightRail accounts={accounts} initialTradingTotalCZK={initialTradingTotalCZK} initialT212={initialT212} />
          </div>
        </div>
      )}
    </div>
  );
}


