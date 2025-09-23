"use client";

import { useEffect, useMemo, useState } from "react";

type Point = { date: string; value: number; currency: string };

export default function PortfolioGrowthChart({ currency }: { currency: string }) {
  const [points, setPoints] = useState<Point[]>([]);
  const [range, setRange] = useState<"1D" | "1W" | "1M" | "1Y" | "MAX">("MAX");

  // Load snapshots from DB
  useEffect(() => {
    (async ()=>{
      try {
        const res = await fetch('/api/integrations/t212/db/snapshots', { cache: 'no-store' });
        const arr = await res.json();
        setPoints(Array.isArray(arr) ? arr.map((x:any)=>({ date: x.id, value: x.total, currency: x.currency })) : []);
      } catch {
        setPoints([]);
      }
    })();
  }, []);

  const data = useMemo(() => {
    const arr = [...points];
    if (range === "MAX") return arr;
    // cut-off podle času
    const now = new Date();
    const cutoff = new Date(now);
    if (range === "1D") cutoff.setDate(now.getDate() - 1);
    if (range === "1W") cutoff.setDate(now.getDate() - 7);
    if (range === "1M") cutoff.setMonth(now.getMonth() - 1);
    if (range === "1Y") cutoff.setFullYear(now.getFullYear() - 1);
    let filtered = arr.filter(p => snapToDate(p.date) >= cutoff);
    // Fallback: pokud je méně než 2 body (např. denní režim), vezmi aspoň poslední 2 body
    if (filtered.length < 2 && arr.length >= 2) {
      filtered = arr.slice(-2);
    }
    return filtered;
  }, [points, range, currency]);

  const rawMin = Math.min(...data.map(d=>d.value));
  const rawMax = Math.max(...data.map(d=>d.value));
  const valForCenter = data.length ? (data[data.length - 1].value) : 0;
  const halfSpan = Math.max(valForCenter - rawMin, rawMax - valForCenter);
  const pad = Math.max(halfSpan * 0.1, 1);
  const min = valForCenter - (halfSpan + pad);
  const max = valForCenter + (halfSpan + pad);
  const valRange = Math.max(1, max - min);

  // Šířku uděláme fluidní přes viewBox; výšku držíme konzistentní
  const dims = { w: 800, h: 260, padTop: 10, padBottom: 28, padLeft: 10, padRight: 64 };
  const innerW = dims.w - dims.padLeft - dims.padRight;
  const innerH = dims.h - dims.padTop - dims.padBottom;

  const latest = data.length ? data[data.length - 1] : null;
  const lastValue = latest?.value ?? 0;

  function snapToDate(id: string): Date {
    // id ve formátu yyyymmdd
    if (!id || id.length !== 8) return new Date();
    const y = Number(id.slice(0,4));
    const m = Number(id.slice(4,6)) - 1;
    const d = Number(id.slice(6,8));
    return new Date(Date.UTC(y, m, d, 0, 0, 0));
  }

  const toX = (i: number) => {
    const n = Math.max(1, data.length - 1);
    return dims.padLeft + (innerW * i) / n;
  };
  const toY = (v: number) => {
    return dims.padTop + innerH * (1 - (v - min) / valRange);
  };

  const yTicks = useMemo(() => {
    if (!data.length) return [] as Array<{ y: number; v: number; current?: boolean }>;
    // krok ~1/6 rozsahu, zarovnat na hezké číslo
    const roughStep = valRange / 6;
    const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)));
    const niceSteps = [1, 2, 2.5, 5, 10];
    const step = niceSteps.map(s=>s*magnitude).reduce((best, s)=> Math.abs(s-roughStep) < Math.abs(best-roughStep) ? s : best, niceSteps[0]*magnitude);
    const values: number[] = [];
    const start = Math.floor(min / step) * step;
    for (let v = start; v <= max + step; v += step) values.push(v);
    // zajistit, že poslední hodnota (aktuální) je mezi tick hodnotami, případně ji přidáme navíc
    if (!values.some(v=> Math.abs(v - lastValue) < step/4)) values.push(lastValue);
    // vyfiltrovat mimo rozsah a setřídit
    const within = values.filter(v=> v >= min - step*0.5 && v <= max + step*0.5).sort((a,b)=>a-b);
    return within.map(v=> ({ v, y: toY(v), current: Math.abs(v - lastValue) < step/4 }));
  }, [data, min, max, valRange, lastValue]);

  const xTicks = useMemo(() => {
    if (data.length <= 1) return [] as Array<{ x: number; label: string }>;
    const count = 5;
    const list: Array<{ x: number; label: string }> = [];
    for (let i = 0; i < count; i++) {
      const idx = Math.round((i * (data.length - 1)) / (count - 1));
      const d = snapToDate(data[idx].date);
      const label = new Intl.DateTimeFormat('cs-CZ', { timeZone: 'Europe/Prague', day: '2-digit', month: '2-digit', year: range==='1D'||range==='1W'||range==='1M'? undefined : '2-digit' }).format(d);
      list.push({ x: toX(idx), label });
    }
    return list;
  }, [data, range]);

  return (
    <div className="glass p-3">
      <div className="flex items-center justify-between mb-2">
        <div className="text-sm text-[var(--muted)]">Růst portfolia v čase</div>
        <div className="flex gap-1">
          {["1D","1W","1M","1Y","MAX"].map((r)=> (
            <button
              key={r}
              onClick={()=> setRange(r as any)}
              className={`px-2 py-0.5 rounded text-[11px] ${range===r? 'bg-[var(--accent)] text-white' : 'hover:bg-black/5'}`}
            >{r}</button>
          ))}
        </div>
      </div>
      {data.length <= 1 ? (
        <div className="text-[13px] text-[var(--muted)]">Zatím málo dat. Otevři stránku pár dní po sobě – budeme průběžně ukládat snapshoty.</div>
      ) : (
        <svg viewBox={`0 0 ${dims.w} ${dims.h}`} className="w-full h-100">
          <defs>
            <linearGradient id="gArea" x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="#4dabf7" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#4dabf7" stopOpacity="0" />
            </linearGradient>
          </defs>

          {/* Osy */}
          <line x1={dims.padLeft} y1={dims.h - dims.padBottom} x2={dims.w - dims.padRight} y2={dims.h - dims.padBottom} stroke="#ddd" strokeWidth="1" />
          <line x1={dims.w - dims.padRight} y1={dims.padTop} x2={dims.w - dims.padRight} y2={dims.h - dims.padBottom} stroke="#ddd" strokeWidth="1" />

          {/* X ticks */}
          {xTicks.map((t, i)=> (
            <g key={i}>
              <line x1={t.x} y1={dims.h - dims.padBottom} x2={t.x} y2={dims.h - dims.padBottom + 4} stroke="#bbb" />
              <text x={t.x} y={dims.h - 6} textAnchor="middle" fontSize="10" fill="#6b7280">{t.label}</text>
            </g>
          ))}

          {/* Y ticks (pravá osa) */}
          {yTicks.map((t, i)=> (
            <g key={`${t.v}-${i}`}>
              <line x1={dims.w - dims.padRight} y1={t.y} x2={dims.w - dims.padRight + 4} y2={t.y} stroke={t.current? '#4dabf7' : '#bbb'} />
              <text x={dims.w - dims.padRight + 6} y={t.y + 3} fontSize="10" fill={t.current? '#1f2937' : '#6b7280'}>
                {new Intl.NumberFormat('cs-CZ', { style: 'currency', currency: latest?.currency || currency }).format(t.v)}
              </text>
            </g>
          ))}

          {/* Čára a plocha */}
          {(() => {
            const pts = data.map((d, i) => `${toX(i)},${toY(d.value)}`).join(' ');
            const area = `${dims.padLeft},${dims.h - dims.padBottom} ${pts} ${dims.w - dims.padRight},${dims.h - dims.padBottom}`;
            return (
              <>
                <polyline fill="none" stroke="#4dabf7" strokeWidth="2" points={pts} />
                <polygon fill="url(#gArea)" points={area} />
              </>
            );
          })()}

          {/* Aktuální bod a vodorovná referenční linka uprostřed */}
          {latest && (
            <>
              <line x1={dims.padLeft} y1={toY(latest.value)} x2={dims.w - dims.padRight} y2={toY(latest.value)} stroke="#4dabf7" strokeDasharray="4 4" opacity="0.4" />
              <circle cx={toX(data.length - 1)} cy={toY(latest.value)} r={3} fill="#4dabf7" />
            </>
          )}
        </svg>
      )}
    </div>
  );
}


