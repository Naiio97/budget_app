"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { OverviewIcon, AccountsIcon, TransactionsIcon, BudgetIcon, InvestmentsIcon, RulesIcon, CategoriesIcon, SettingsIcon } from "./icons";

const links = [
  { href: "/", label: "Overview", Icon: OverviewIcon, title: "Přehled" },
  { href: "/accounts", label: "Accounts", Icon: AccountsIcon, title: "Účty" },
  { href: "/transactions", label: "Transactions", Icon: TransactionsIcon, title: "Transakce" },
  { href: "/budget", label: "Budget", Icon: BudgetIcon, title: "Rozpočet" },
  { href: "/investments", label: "Investments", Icon: InvestmentsIcon, title: "Investice" },
  { href: "/rules", label: "Rules", Icon: RulesIcon, title: "Pravidla" },
  { href: "/categories", label: "Categories", Icon: CategoriesIcon, title: "Kategorie" },
  { href: "/settings", label: "Settings", Icon: SettingsIcon, title: "Nastavení" },
] as const;

export default function SideNavBar() {
  const pathname = usePathname();

  return (
    <div className="hidden md:flex items-center justify-center w-full">
      <nav className="glass rounded-full px-2 py-1 inline-flex items-center gap-2">
        {links.map((l) => {
          const active = pathname === l.href || (l.href !== "/" && pathname.startsWith(l.href));
          return (
            <Link key={l.href} href={l.href} title={l.title} aria-current={active ? "page" : undefined}>
              {active ? (
                <span className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-white text-[13px] font-medium">
                  <l.Icon size={16} />
                  <span>{l.label}</span>
                </span>
              ) : (
                <span className="icon-ghost" aria-hidden><l.Icon size={16} /></span>
              )}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}