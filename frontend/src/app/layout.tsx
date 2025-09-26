// app/layout.tsx
import type { Metadata } from "next";
import "./globals.css";
import { Urbanist } from "next/font/google";
import SideNavBar from "@/components/sideNavBar";
import RightRail from "@/components/rightRail";
import { prisma } from "@/lib/prisma";
import Toaster from "@/components/Toaster";
import MobileTopBar from "@/components/MobileTopBar";

export const metadata: Metadata = {
  title: "Budget App",
  description: "Osobní rozpočet",
};

const urbanist = Urbanist({ subsets: ["latin"], display: "swap" });

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const accounts = await (prisma as any).account.findMany({
    where: { isVisible: { not: false } },
    include: { institution: { select: { logo: true } } },
    orderBy: [{ provider: "asc" }, { accountName: "asc" }],
  });

  const accountsForClient = (accounts as Array<any>).map((a: any) => ({
    id: a.id,
    provider: a.provider,
    accountName: a.accountName,
    customName: a.customName,
    currency: a.currency,
    iban: a.iban,
    balanceCZK: a.balanceCZK,
    asOf: (a.asOf as Date).toISOString(),
    connectionId: a.connectionId,
    institutionLogo: a.institution?.logo || null,
  }));

  // Spočítej Trading 212 total (CZK) na serveru, aby se zobrazil hned
  let initialTradingTotalCZK = 0;
  let initialT212Positions: Array<{ ticker: string; quantity: number; price: number; currency: string }> = [];
  let initialT212Cash: { amount: number; currency: string } | null = null;
  try {
    const [positions, cash, latestFx] = await Promise.all([
      (prisma as any).t212Position.findMany().catch(() => []),
      (prisma as any).t212Cash.findUnique({ where: { id: "t212-cash" } }).catch(() => null),
      (prisma as any).fxRate.findFirst({ orderBy: { date: "desc" } }).catch(() => null),
    ]);
    let fxMap: Record<string, { amount: number; rate: number }> = {};
    if (latestFx?.date) {
      const fxList = await (prisma as any).fxRate.findMany({ where: { date: latestFx.date } }).catch(() => []);
      fxMap = Object.fromEntries((fxList as Array<any>).map(r => [r.currency, { amount: r.amount, rate: r.rate }]));
      fxMap["CZK"] = { amount: 1, rate: 1 };
    }
    const convert = (value: number, currency: string) => {
      const r = fxMap[currency];
      if (!r) return 0;
      return (value / r.amount) * r.rate;
    };
    const posCZK = (positions as Array<any>).reduce((s, p) => s + convert((p.curPrice || 0) * (p.quantity || 0), String(p.currency || "EUR")), 0);
    const cashCZK = cash ? convert(Number(cash.amount || 0), String(cash.currency || "EUR")) : 0;
    initialTradingTotalCZK = Math.round(posCZK + cashCZK);
    initialT212Positions = (positions as Array<any>).slice(0,3).map((p:any)=>({
      ticker: String(p.ticker || ""),
      quantity: Number(p.quantity || 0),
      price: Number(p.curPrice || p.currentPrice || 0),
      currency: String(p.currency || "EUR"),
    }));
    if (cash) initialT212Cash = { amount: Number(cash.amount || 0), currency: String(cash.currency || "EUR") };
  } catch {
    initialTradingTotalCZK = 0;
    initialT212Positions = [];
    initialT212Cash = null;
  }
  return (
    <html lang="cs" suppressHydrationWarning>
      {/* stránka se scrolluje CELÁ jako jeden proud */}
      <body className={`bg-liquid overflow-y-auto overflow-x-hidden ${urbanist.className}`}>
        {/* žádný sticky ani fixní výšky na sloupcích */}
        <div className="md:hidden px-3 sm:px-4 pt-3">
          <MobileTopBar accounts={accountsForClient} initialTradingTotalCZK={initialTradingTotalCZK} initialT212={{ positions: initialT212Positions, cash: initialT212Cash }} />
        </div>
        <div className="px-3 sm:px-4 py-4 sm:py-6">
          {/* Top nav bar uprostřed */}
          <div className="mb-3 flex justify-center">
            <SideNavBar />
          </div>
          <div className="grid grid-cols-1 md:grid-cols-[1fr_300px] lg:grid-cols-[1fr_320px] gap-3 sm:gap-4 items-start">
              <main className="space-y-4 sm:space-y-6">
                {children}
              </main>
              <aside className="hidden md:block">
                <div className="space-y-4">
                  <RightRail accounts={accountsForClient} initialTradingTotalCZK={initialTradingTotalCZK} initialT212={{ positions: initialT212Positions, cash: initialT212Cash }} />
                </div>
              </aside>
          </div>
        </div>
        <Toaster />
      </body>
    </html>
  );
}
