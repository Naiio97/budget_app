"use client";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { formatDateOnly } from "@/lib/dateUtils";
import { TxRow } from "@/types/transactions";
import TransactionCategorySelector from "@/components/TransactionCategorySelector";

const fmtCZK = (n:number)=>new Intl.NumberFormat("cs-CZ",{style:"currency",currency:"CZK"}).format(n);

export default function TransactionsList({
  rows,
  height = 520,
  categories = [],
  autoLoadEnabled = true,
  onLoadMore,
  isLoadingMore = false,
  skeletonCount = 3,
  rowsPerPage = 10,
  fitViewport = true,
  reserveBottom = 64,
  hasMore = true,
  showLoadMoreButton = false,
  loadMoreLabel = "Načíst další",
  loadingLabel = "Načítám…",
  showActions = false,
}: {
  rows: TxRow[];
  height?: number;
  categories?: Array<{ id: string; name: string }>;
  autoLoadEnabled?: boolean;
  onLoadMore?: () => void | Promise<void>;
  isLoadingMore?: boolean;
  skeletonCount?: number;
  rowsPerPage?: number;
  fitViewport?: boolean;
  reserveBottom?: number;
  hasMore?: boolean;
  showLoadMoreButton?: boolean;
  loadMoreLabel?: string;
  loadingLabel?: string;
  showActions?: boolean;
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const [scrollbarPad, setScrollbarPad] = useState(0);
  const headerRef = useRef<HTMLTableSectionElement | null>(null);
  const firstRowRef = useRef<HTMLTableRowElement | null>(null);
  const [computedHeight, setComputedHeight] = useState<number | null>(null);

  // Stav pro úpravu transakce
  const [editOpen, setEditOpen] = useState(false);
  const [editing, setEditing] = useState<TxRow | null>(null);
  const [editDate, setEditDate] = useState<string>("");
  const [editTime, setEditTime] = useState<string>("");
  const [editAmount, setEditAmount] = useState<string>("");
  const [editIsIncome, setEditIsIncome] = useState<boolean>(false);
  const [editDesc, setEditDesc] = useState<string>("");
  const [editCategoryId, setEditCategoryId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // Seřazeno podle data (nové první)
  const sorted = useMemo(() => [...rows].sort((a,b)=> +new Date(b.ts) - +new Date(a.ts)), [rows]);

  // Autoload na konci seznamu (v rámci scrollovatelného okna)
  useEffect(() => {
    const root = containerRef.current, sentinel = sentinelRef.current;
    if (!root || !sentinel || !autoLoadEnabled || hasMore === false) return;
    const io = new IntersectionObserver((entries)=>{
      const e = entries[0];
      if (!e.isIntersecting) return;
      const r = onLoadMore?.();
      if (r && typeof (r as any).then === "function") {
        (r as Promise<void>).catch(()=>{});
      }
    }, { root, rootMargin: "160px 0px" });
    io.observe(sentinel);
    return ()=>io.disconnect();
  }, [autoLoadEnabled, onLoadMore, hasMore]);

  // Rezervace místa pro scrollbar (stabilní šířka, bez cuknutí)
  const recomputeScrollbar = () => {
    const el = containerRef.current;
    if (!el) return;
    const pad = el.offsetWidth - el.clientWidth;
    setScrollbarPad(pad > 0 ? pad : 0);
  };
  useLayoutEffect(() => {
    recomputeScrollbar();
  }, []);
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => recomputeScrollbar());
    ro.observe(el);
    window.addEventListener('resize', recomputeScrollbar);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', recomputeScrollbar);
    };
  }, []);

  // Dynamická výška: přesně N řádků + hlavička, případně omezit na viewport
  const recomputeHeight = () => {
    const headerEl = headerRef.current as HTMLElement | null;
    const rowEl = firstRowRef.current as HTMLElement | null;
    const containerEl = containerRef.current as HTMLElement | null;
    const headerH = headerEl?.getBoundingClientRect().height || 40;
    const rowH = rowEl?.getBoundingClientRect().height || 48;
    let desired = Math.ceil(headerH + rowsPerPage * rowH + 2);

    if (fitViewport && containerEl) {
      const top = containerEl.getBoundingClientRect().top;
      const available = Math.max(200, Math.floor(window.innerHeight - top - reserveBottom));
      desired = Math.min(desired, available);
    }
    setComputedHeight(desired);
  };

  useLayoutEffect(() => {
    recomputeHeight();
    // také po krátké prodlevě kvůli renderu fontů/layoutu
    const t = setTimeout(recomputeHeight, 50);
    return () => clearTimeout(t);
  }, [rows.length, rowsPerPage, fitViewport]);
  useEffect(() => {
    const onResize = () => recomputeHeight();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const handleLoadMoreClick = () => {
    if (isLoadingMore) return;
    onLoadMore?.();
  };

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        className="glass overflow-y-scroll overflow-x-hidden hide-scrollbar"
        style={{ maxHeight: computedHeight ?? height, height: computedHeight ?? height, paddingRight: scrollbarPad, boxSizing: "content-box" as any }}
      >
        <table className="w-full text-xs sm:text-sm table-fixed">
          <thead ref={headerRef} className="sticky top-0 z-10 bg-white border-b hairline shadow-[0_2px_8px_rgba(0,0,0,0.06)] text-[var(--muted)] text-[11px] sm:text-[12px]">
            <tr>
              <th className="text-left px-2 sm:px-3 py-1.5 whitespace-nowrap">Datum</th>
              <th className="text-left px-2 sm:px-3 py-1.5">Popis</th>
              <th className="hidden sm:table-cell text-left px-2 sm:px-3 py-1.5">Kategorie</th>
              <th className="text-right px-2 sm:px-3 py-1.5 whitespace-nowrap">Částka</th>
              {showActions && (<th className="text-right px-2 sm:px-3 py-1.5 whitespace-nowrap">Akce</th>)}
            </tr>
          </thead>
          <tbody>
            {sorted.map((t, idx) => (
              <tr ref={idx === 0 ? firstRowRef : undefined} key={t.id} className="border-t hairline hover:bg-white/50 transition will-change-transform animate-[fadeIn_200ms_ease]">
                <td className="px-2 sm:px-3 py-1.5 align-top whitespace-nowrap text-[12px]">{formatDateOnly(t.ts)}</td>
                <td className="px-2 sm:px-3 py-1.5 align-top">
                  <div className="font-medium text-[12px] truncate leading-tight">{t.rawDescription}</div>
                  {t.accountDisplayName && (
                    <div className="text-[10px] text-[var(--muted)] truncate leading-snug">{t.accountDisplayName}</div>
                  )}
                  {/* Kategorie na mobilu pod popisem */}
                  <div className="sm:hidden mt-1">
                    <TransactionCategorySelector transaction={t} categories={categories} />
                  </div>
                </td>
                <td className="hidden sm:table-cell px-2 sm:px-3 py-1.5 align-top">
                  <TransactionCategorySelector transaction={t} categories={categories} />
                </td>
                <td className={"px-2 sm:px-3 py-1.5 align-top text-right tabular-nums min-w-[84px] sm:min-w-[96px] " + (t.amountCZK<0?"text-[color:var(--danger)]":"text-[color:var(--success)]")}>
                  <span className="text-[12px] sm:text-[13px]">{fmtCZK(t.amountCZK)}</span>
                </td>
                {showActions && (
                  <td className="px-2 sm:px-3 py-1.5 align-top text-right whitespace-nowrap">
                    <button
                      className="text-[11px] sm:text-[12px] px-2 py-1 rounded hover:bg-black/5"
                      onClick={() => {
                        setEditing(t);
                        const d = new Date(t.ts);
                        const pad = (n:number)=> String(n).padStart(2,'0');
                        setEditDate(`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`);
                        setEditTime(`${pad(d.getHours())}:${pad(d.getMinutes())}`);
                        setEditIsIncome(t.amountCZK >= 0);
                        setEditAmount(String(Math.abs(t.amountCZK)));
                        setEditDesc(t.rawDescription || "");
                        setEditCategoryId(t.categoryId ?? null);
                        setEditOpen(true);
                      }}
                    >Upravit</button>
                    <button
                      className="ml-1 text-[11px] sm:text-[12px] px-2 py-1 rounded hover:bg-black/5 text-[color:var(--danger)]"
                      onClick={async()=>{
                        if (!confirm('Opravdu smazat transakci?')) return;
                        try {
                          const resp = await fetch(`/api/transactions/${t.id}`, { method: 'DELETE' });
                          if (resp.status === 204) {
                            window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Transakce smazána', type: 'success' } }));
                            router.refresh();
                          } else {
                            const data = await resp.json().catch(()=>({error:'Mazání selhalo'}));
                            throw new Error(data.error || 'Mazání selhalo');
                          }
                        } catch (e:any) {
                          window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: e?.message || 'Chyba při mazání', type: 'error' } }));
                        }
                      }}
                    >Smazat</button>
                  </td>
                )}
              </tr>
            ))}

            {isLoadingMore && Array.from({ length: skeletonCount }).map((_, i) => (
              <tr key={`skel-${i}`} className="border-t hairline">
                <td className="px-2 sm:px-3 py-2.5"><div className="h-3.5 rounded skel" /></td>
                <td className="px-2 sm:px-3 py-2.5"><div className="h-3.5 rounded skel w-40" /><div className="h-3 rounded skel w-20 mt-1" /></td>
                <td className="hidden sm:table-cell px-2 sm:px-3 py-2.5"><div className="h-3.5 rounded skel w-20" /></td>
                <td className="px-2 sm:px-3 py-2.5"><div className="h-3.5 rounded skel w-16 ml-auto" /></td>
              </tr>
            ))}
            <tr>
              <td colSpan={4}>
                {autoLoadEnabled && (hasMore ?? true) && <div ref={sentinelRef} />}
              </td>
            </tr>
          </tbody>
          {/* Sticky footer odstraněn, tlačítko je mimo scroll box */}
        </table>
      </div>
      {showLoadMoreButton && (hasMore ?? true) && (
        <div className="pt-2">
          <button
            onClick={handleLoadMoreClick}
            disabled={isLoadingMore}
            className="mx-auto block px-2 py-1 rounded text-[13px] text-[var(--muted)] bg-transparent hover:bg-black/5 transition disabled:opacity-50"
          >
            {isLoadingMore ? loadingLabel : loadMoreLabel}
          </button>
        </div>
      )}
      {/* Modal pro úpravu transakce */}
      {editOpen && editing && (
        <div className="fixed inset-0 z-[1000]">
          <div className="absolute inset-0 bg-black/50" onClick={() => setEditOpen(false)} />
          <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-[95vw] max-w-[560px]">
            <div className="bg-white p-5 rounded-2xl shadow-2xl border border-black/10">
              <div className="flex items-center justify-between mb-3">
                <div className="text-sm font-medium">Upravit transakci</div>
                <button className="text-[13px] text-[var(--muted)] hover:text-black" onClick={() => setEditOpen(false)}>Zavřít</button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-5 gap-2">
                <div className="md:col-span-2 grid grid-cols-2 gap-2 items-end">
                  <div>
                    <label className="block text-[11px] text-[var(--muted)] mb-1">Datum</label>
                    <input type="date" className="glass px-2 py-1 rounded w-full text-sm border border-white/20" value={editDate} onChange={(e)=>setEditDate(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-[11px] text-[var(--muted)] mb-1">Čas (24h)</label>
                    <input type="time" className="glass px-2 py-1 rounded w-full text-sm border border-white/20" value={editTime} onChange={(e)=>setEditTime(e.target.value)} />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-[var(--muted)] mb-1">Částka (CZK)</label>
                  <input
                    type="number"
                    className="glass px-2 py-1 rounded w-full text-sm text-right border border-white/20"
                    placeholder="0"
                    value={editAmount}
                    onChange={(e)=>setEditAmount(e.target.value)}
                  />
                  <div className="mt-1 flex items-center gap-1">
                    <button
                      className={(editIsIncome?"bg-black/5 ":"") + "px-2 py-0.5 rounded text-xs hover:bg-black/10"}
                      onClick={(e)=>{ e.preventDefault(); setEditIsIncome(true); }}
                      type="button"
                      title="Příjem"
                    >Příjem</button>
                    <button
                      className={(!editIsIncome?"bg-black/5 ":"") + "px-2 py-0.5 rounded text-xs hover:bg-black/10"}
                      onClick={(e)=>{ e.preventDefault(); setEditIsIncome(false); }}
                      type="button"
                      title="Výdaj"
                    >Výdaj</button>
                  </div>
                </div>
                <div className="md:col-span-2">
                  <label className="block text-[11px] text-[var(--muted)] mb-1">Popis</label>
                  <input
                    type="text"
                    className="glass px-2 py-1 rounded w-full text-sm border border-white/20"
                    placeholder="Popis transakce"
                    value={editDesc}
                    onChange={(e)=>setEditDesc(e.target.value)}
                  />
                </div>
                <div className="md:col-span-3">
                  <label className="block text-[11px] text-[var(--muted)] mb-1">Kategorie</label>
                  <select
                    className="glass px-2 py-1 rounded w-full text-sm border border-white/20"
                    value={editCategoryId ?? ''}
                    onChange={(e)=>setEditCategoryId(e.target.value || null)}
                  >
                    <option value="">Nezařazeno</option>
                    {categories?.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div className="flex items-end justify-end md:col-span-2 gap-2">
                  <button
                    className="px-3 py-1.5 rounded text-sm bg-black/5 hover:bg-black/10"
                    onClick={()=>setEditOpen(false)}
                  >Zrušit</button>
                  <button
                    className="px-3 py-1.5 rounded text-sm bg-[var(--accent)] text-white disabled:opacity-60"
                    disabled={saving || !editAmount.trim()}
                    onClick={async()=>{
                      if (!editing) return;
                      try {
                        setSaving(true);
                        const iso = new Date(`${editDate}T${editTime}`).toISOString();
                        const amtRaw = Math.round(Number(editAmount) || 0);
                        const amt = editIsIncome ? Math.abs(amtRaw) : -Math.abs(amtRaw);
                        const body: any = { ts: iso, amountCZK: amt, rawDescription: editDesc, categoryId: editCategoryId };
                        const resp = await fetch(`/api/transactions/${editing.id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
                        if (!resp.ok) {
                          const data = await resp.json().catch(()=>({error:'Uložení selhalo'}));
                          throw new Error(data.error || 'Uložení selhalo');
                        }
                        window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: 'Transakce upravena', type: 'success' } }));
                        setEditOpen(false);
                        router.refresh();
                      } catch (e:any) {
                        window.dispatchEvent(new CustomEvent('app-toast', { detail: { message: e?.message || 'Chyba při ukládání', type: 'error' } }));
                      } finally {
                        setSaving(false);
                      }
                    }}
                  >Uložit</button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}


