import { prisma } from "@/lib/prisma";
import PortfolioGrowthChart from "@/components/PortfolioGrowthChart";

type FxMap = Record<string, { amount: number; rate: number }>;

export default async function InvestmentsPage() {
  // Načti pozice, hotovost, poslední FX a historické snapshoty z DB
  const [positions, cash, latestFx, snapshots] = await Promise.all([
    (prisma as any).t212Position.findMany().catch(() => []),
    (prisma as any).t212Cash.findUnique({ where: { id: "t212-cash" } }).catch(() => null),
    (prisma as any).fxRate.findFirst({ orderBy: { date: "desc" } }).catch(() => null),
    (prisma as any).t212Snapshot.findMany({ orderBy: { createdAt: "asc" } }).catch(()=>[]),
  ]);

  let fxMap: FxMap = { CZK: { amount: 1, rate: 1 } };
  if (latestFx?.date) {
    const fxList = await (prisma as any).fxRate
      .findMany({ where: { date: latestFx.date } })
      .catch(() => []);
    fxMap = Object.fromEntries(
      (fxList as Array<any>).map((r) => [r.currency, { amount: r.amount, rate: r.rate }])
    ) as FxMap;
    fxMap["CZK"] = { amount: 1, rate: 1 };
  }

  // Pomocné funkce: převod na CZK a z CZK na EUR
  const toCZK = (value: number, currency: string) => {
    const r = fxMap[currency];
    if (!r) return 0;
    return (value / r.amount) * r.rate;
  };
  const eurUnitCZK = fxMap["EUR"] ? fxMap["EUR"].rate / fxMap["EUR"].amount : null;
  const czkToEUR = (czk: number) => (eurUnitCZK ? czk / eurUnitCZK : 0);

  // Pozice a hotovost v EUR (ne v CZK)
  const positionsForClient = (positions as Array<any>).map((p) => {
    const price = Number(p.curPrice || p.currentPrice || 0);
    const qty = Number(p.quantity || 0);
    const ccy = String(p.currency || "EUR");
    const valueBase = price * qty;
    const valueEUR = czkToEUR(toCZK(valueBase, ccy));
    return {
      ticker: String(p.ticker || ""),
      quantity: qty,
      currency: ccy,
      price,
      valueEUR: Math.round(valueEUR),
      valueBase,
    };
  });

  const cashBase = cash ? Number(cash.amount || 0) : 0;
  const cashCurrency = cash ? String(cash.currency || "EUR") : "EUR";
  const cashEUR = Math.round(czkToEUR(toCZK(cashBase, cashCurrency)));
  const positionsEUR = positionsForClient.reduce((s, p) => s + p.valueEUR, 0);
  const totalEUR = positionsEUR + cashEUR;

  // Historie portfolia – sjednoť na EUR
  const history = (snapshots as Array<any>).map(s => {
    const val = Number(s.total || 0);
    const cur = String(s.currency || "EUR");
    const eur = cur === "EUR" ? val : czkToEUR(toCZK(val, cur));
    return { t: (s.createdAt as Date).toISOString(), v: eur };
  });

  // Změna od začátku záznamu (pro textový údaj)
  const changeSinceStart = (() => {
    if (!history.length) return null;
    const last = history[history.length - 1];
    const first = history[0];
    return last.v - first.v;
  })();

  return (
    <div className="space-y-4">
      <div className="glass p-3 sm:p-4">
        <div className="text-[13px] text-[var(--muted)] mb-1">Hodnota portfolia</div>
        <div className="text-2xl sm:text-3xl font-semibold tracking-tight">
          {new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "EUR" }).format(totalEUR)}
        </div>
      </div>
      <div className="mt-3">
          <PortfolioGrowthChart currency="EUR" />
          {changeSinceStart !== null && (
            <div className={`mt-1 text-[12px] ${changeSinceStart>=0?"text-[color:var(--success)]":"text-[color:var(--danger)]"}`}>
              {changeSinceStart>=0?"+":""}{new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "EUR" }).format(changeSinceStart)} od začátku záznamu
            </div>
          )}
      </div>
      <div className="grid gap-3 sm:gap-4 grid-cols-1 sm:grid-cols-3">
        <div className="glass p-3 sm:p-4">
          <div className="text-[12px] text-[var(--muted)] mb-1">Hotovost</div>
          <div className="text-lg font-semibold">
            {new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "EUR" }).format(cashEUR)}
          </div>
          <div className="text-[12px] text-[var(--muted)]">{cashCurrency}</div>
        </div>
        <div className="glass p-3 sm:p-4">
          <div className="text-[12px] text-[var(--muted)] mb-1">Pozice (EUR)</div>
          <div className="text-lg font-semibold">
            {new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "EUR" }).format(positionsEUR)}
          </div>
        </div>
        <div className="glass p-3 sm:p-4">
          <div className="text-[12px] text-[var(--muted)] mb-1">Alokace (Top 5)</div>
          <div className="space-y-1">
            {positionsForClient
              .slice()
              .sort((a,b)=> b.valueEUR - a.valueEUR)
              .slice(0,5)
              .map(p=>{
                const pct = totalEUR? Math.round((p.valueEUR/totalEUR)*100):0;
                return (
                  <div key={p.ticker} className="text-[12px]">
                    <div className="flex justify-between"><span className="mr-2 truncate">{p.ticker}</span><span>{pct}%</span></div>
                    <div className="h-1.5 bg-black/10 rounded">
                      <div className="h-1.5 rounded bg-[var(--accent)]" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
          </div>
        </div>
      </div>

      <div className="glass overflow-hidden">
        <table className="w-full text-xs sm:text-sm">
          <thead className="bg-white text-[var(--muted)] text-[11px] sm:text-[12px]">
            <tr>
              <th className="text-left px-3 sm:px-4 py-2">Ticker</th>
              <th className="text-right px-3 sm:px-4 py-2">Množství</th>
              <th className="text-right px-3 sm:px-4 py-2 hidden sm:table-cell">Cena</th>
              <th className="text-right px-3 sm:px-4 py-2">Hodnota (EUR)</th>
            </tr>
          </thead>
          <tbody>
            {positionsForClient.map((p) => (
              <tr key={p.ticker} className="border-t hairline">
                <td className="px-3 sm:px-4 py-2">
                  <div className="font-medium text-[12px]">{p.ticker}</div>
                  <div className="sm:hidden text-[10px] text-[var(--muted)]">{p.currency}</div>
                </td>
                <td className="px-3 sm:px-4 py-2 text-right tabular-nums">{p.quantity}</td>
                <td className="px-3 sm:px-4 py-2 text-right hidden sm:table-cell tabular-nums">
                  {new Intl.NumberFormat("cs-CZ", { style: "currency", currency: p.currency }).format(p.price)}
                </td>
                <td className="px-3 sm:px-4 py-2 text-right tabular-nums">
                  {new Intl.NumberFormat("cs-CZ", { style: "currency", currency: "EUR" }).format(p.valueEUR)}
                </td>
              </tr>
            ))}
            {positionsForClient.length === 0 && (
              <tr>
                <td colSpan={4} className="px-3 sm:px-4 py-6 text-center text-[var(--muted)]">Žádné pozice</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
