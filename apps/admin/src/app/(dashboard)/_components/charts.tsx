"use client";

// Hand-rolled SVG charts for the dashboard: no chart library. Colours come
// from theme tokens through `currentColor` (`text-primary`, `text-muted-foreground`),
// every chart has role="img" + an aria-label summary + a visually hidden
// data table, and motion is motion-safe only (globals.css keyframes).
import Link from "next/link";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { KeyboardEvent, PointerEvent, ReactNode } from "react";

/* ------------------------------------------------------------------ */
/* Number formatting                                                    */
/* ------------------------------------------------------------------ */

/** Round DOWN to one decimal so 999,999 reads 999.9K, never 1.0M. */
function oneDecimalDown(value: number, unit: number): string {
  const scaled = Math.floor((value / unit) * 10) / 10;
  return Number.isInteger(scaled) ? String(scaled) : scaled.toFixed(1);
}

/** Compact count: exact under 10,000, then K / M with one decimal rounded down. */
export function formatCompact(value: number): string {
  const abs = Math.abs(value);
  if (abs < 10_000) return value.toLocaleString("en-US");
  if (abs < 1_000_000) return `${oneDecimalDown(value, 1_000)}K`;
  return `${oneDecimalDown(value, 1_000_000)}M`;
}

/** Compact taka from integer poisha, e.g. ৳25,340 / ৳125.4K. */
export function formatCompactTaka(poisha: number): string {
  return `৳${formatCompact(Math.floor(poisha / 100))}`;
}

/** 4–5 round ticks from zero that cover `max`. */
export function niceTicks(max: number, intervals = 4): number[] {
  if (max <= 0) return [0, 1, 2, 3, 4];
  const rough = max / intervals;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = ([1, 2, 2.5, 5, 10].find((m) => m * magnitude >= rough) ?? 10) * magnitude;
  const count = Math.max(1, Math.ceil(max / step));
  return Array.from({ length: count + 1 }, (_, i) => i * step);
}

function useElementWidth<T extends HTMLElement>(): [React.RefObject<T | null>, number] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry) setWidth(Math.round(entry.contentRect.width));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, width];
}

/* ------------------------------------------------------------------ */
/* Sparkline                                                            */
/* ------------------------------------------------------------------ */

export function Sparkline({ values, label, className = "text-primary" }: { values: readonly number[]; label: string; className?: string }) {
  const width = 96;
  const height = 28;
  if (values.length < 2) return null;
  const max = Math.max(...values, 1);
  const step = width / (values.length - 1);
  const d = values
    .map((v, i) => `${i === 0 ? "M" : "L"}${(i * step).toFixed(1)},${(height - 2 - (v / max) * (height - 4)).toFixed(1)}`)
    .join(" ");
  return (
    <svg viewBox={`0 0 ${width} ${height}`} width={width} height={height} role="img" aria-label={label} className={`shrink-0 overflow-visible ${className}`}>
      <path
        d={d}
        pathLength={1}
        fill="none"
        stroke="currentColor"
        strokeWidth={1.5}
        strokeLinecap="round"
        strokeLinejoin="round"
        className="motion-safe:animate-[qe-draw_600ms_ease-out_both]"
        style={{ strokeDasharray: 1 }}
      />
    </svg>
  );
}

/* ------------------------------------------------------------------ */
/* Area chart                                                           */
/* ------------------------------------------------------------------ */

export type AreaPoint = {
  /** ISO date, used as the key. */
  key: string;
  /** Short axis label, e.g. "12 Dec". */
  label: string;
  value: number;
  orders: number;
  previous?: number;
};

export function AreaChart({
  points,
  formatValue,
  formatTick,
  summary,
  lastIncomplete = false,
  valueLabel = "Revenue",
  previousLabel = "Previous period",
}: {
  points: readonly AreaPoint[];
  formatValue: (v: number) => string;
  formatTick: (v: number) => string;
  summary: string;
  lastIncomplete?: boolean;
  valueLabel?: string;
  previousLabel?: string;
}) {
  const [wrapRef, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);
  const gradientId = useId();
  const height = width < 480 ? 200 : 248;
  const pad = { top: 12, right: 12, bottom: 28, left: width < 480 ? 44 : 56 };
  const plotW = Math.max(0, width - pad.left - pad.right);
  const plotH = height - pad.top - pad.bottom;

  const hasPrevious = points.some((p) => p.previous !== undefined);
  const max = Math.max(1, ...points.map((p) => Math.max(p.value, p.previous ?? 0)));
  const ticks = niceTicks(max);
  const top = ticks[ticks.length - 1] ?? 1;
  const n = points.length;
  const x = (i: number) => pad.left + (n <= 1 ? plotW / 2 : (i / (n - 1)) * plotW);
  const y = (v: number) => pad.top + plotH - (v / top) * plotH;

  const xTickIdx = useMemo(() => {
    if (n === 0) return [];
    const want = width < 480 ? 4 : 6;
    const stepIdx = Math.max(1, Math.round((n - 1) / (want - 1)));
    const idx: number[] = [];
    for (let i = 0; i < n; i += stepIdx) idx.push(i);
    if (idx[idx.length - 1] !== n - 1) {
      if (n - 1 - (idx[idx.length - 1] ?? 0) < stepIdx / 2) idx.pop();
      idx.push(n - 1);
    }
    return idx;
  }, [n, width]);

  const line = (vals: number[]) => vals.map((v, i) => `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const values = points.map((p) => p.value);
  const solidCount = lastIncomplete && n > 2 ? n - 1 : n;
  const solid = line(values.slice(0, solidCount));
  const area = n > 1 ? `${line(values)} L${x(n - 1).toFixed(1)},${y(0)} L${x(0).toFixed(1)},${y(0)} Z` : "";
  const previous = hasPrevious ? line(points.map((p) => p.previous ?? 0)) : "";

  function indexFromPointer(event: PointerEvent<SVGSVGElement>) {
    const rect = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - rect.left - pad.left;
    const i = Math.round((px / Math.max(1, plotW)) * (n - 1));
    return Math.min(n - 1, Math.max(0, i));
  }

  function onKeyDown(event: KeyboardEvent<SVGSVGElement>) {
    if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
      event.preventDefault();
      setActive((cur) => {
        const base = cur ?? (event.key === "ArrowRight" ? -1 : n);
        return Math.min(n - 1, Math.max(0, base + (event.key === "ArrowRight" ? 1 : -1)));
      });
    } else if (event.key === "Escape") {
      setActive(null);
    }
  }

  const activePoint = active !== null ? points[active] : undefined;

  return (
    <div ref={wrapRef} className="relative w-full touch-pan-y" style={{ height }}>
      {width > 0 ? (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={summary}
          tabIndex={0}
          className="block rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring/40"
          onPointerMove={(e) => setActive(indexFromPointer(e))}
          onPointerDown={(e) => setActive(indexFromPointer(e))}
          onPointerLeave={() => setActive(null)}
          onFocus={() => setActive((cur) => cur ?? n - 1)}
          onBlur={() => setActive(null)}
          onKeyDown={onKeyDown}
        >
          <defs>
            <linearGradient id={gradientId} x1="0" x2="0" y1="0" y2="1">
              <stop offset="0%" stopColor="currentColor" stopOpacity={0.16} />
              <stop offset="100%" stopColor="currentColor" stopOpacity={0} />
            </linearGradient>
          </defs>

          {/* grid + y ticks */}
          <g className="text-muted-foreground">
            {ticks.map((t) => (
              <g key={t}>
                <line x1={pad.left} x2={width - pad.right} y1={y(t)} y2={y(t)} stroke="currentColor" strokeOpacity={t === 0 ? 0.35 : 0.12} />
                <text x={pad.left - 8} y={y(t)} dy="0.32em" textAnchor="end" fill="currentColor" fontSize={11} className="tabular-nums">
                  {formatTick(t)}
                </text>
              </g>
            ))}
            {xTickIdx.map((i) => (
              <text key={i} x={x(i)} y={height - 8} textAnchor={i === 0 ? "start" : i === n - 1 ? "end" : "middle"} fill="currentColor" fontSize={11}>
                {points[i]?.label}
              </text>
            ))}
          </g>

          {previous ? (
            <path d={previous} fill="none" stroke="currentColor" strokeWidth={1.5} strokeDasharray="4 4" className="text-muted-foreground/60" />
          ) : null}

          <g className="text-primary">
            {area ? <path d={area} fill={`url(#${gradientId})`} className="motion-safe:animate-[qe-fade_600ms_ease-out_both]" /> : null}
            <path
              d={solid}
              pathLength={1}
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              className="motion-safe:animate-[qe-draw_600ms_ease-out_both]"
              style={{ strokeDasharray: 1 }}
            />
            {lastIncomplete && n > 2 ? (
              <path
                d={`M${x(n - 2).toFixed(1)},${y(values[n - 2] ?? 0).toFixed(1)} L${x(n - 1).toFixed(1)},${y(values[n - 1] ?? 0).toFixed(1)}`}
                fill="none"
                stroke="currentColor"
                strokeWidth={2}
                strokeDasharray="1 4"
                strokeLinecap="round"
              />
            ) : null}
          </g>

          {activePoint && active !== null ? (
            <g>
              <line x1={x(active)} x2={x(active)} y1={pad.top} y2={pad.top + plotH} stroke="currentColor" className="text-foreground/20" />
              <circle cx={x(active)} cy={y(activePoint.value)} r={4} className="fill-card text-primary" stroke="currentColor" strokeWidth={2} />
            </g>
          ) : null}
        </svg>
      ) : null}

      {activePoint && active !== null ? (
        <div
          aria-live="polite"
          className="pointer-events-none absolute top-2 z-10 min-w-[150px] rounded-lg bg-inverse px-3 py-2 text-xs text-inverse-foreground shadow-lg"
          style={{
            left: Math.min(Math.max(x(active) - 75, 0), Math.max(0, width - 160)),
          }}
        >
          <p className="font-medium">
            {activePoint.label}
            {lastIncomplete && active === n - 1 ? " (so far)" : ""}
          </p>
          <p className="mt-1 flex justify-between gap-4 tabular-nums">
            <span className="opacity-70">{valueLabel}</span>
            {formatValue(activePoint.value)}
          </p>
          <p className="flex justify-between gap-4 tabular-nums">
            <span className="opacity-70">Orders</span>
            {activePoint.orders}
          </p>
          {activePoint.previous !== undefined ? (
            <p className="flex justify-between gap-4 tabular-nums">
              <span className="opacity-70">{previousLabel}</span>
              {formatValue(activePoint.previous)}
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="sr-only">
        <table>
        <caption>{summary}</caption>
        <thead>
          <tr>
            <th scope="col">Date</th>
            <th scope="col">{valueLabel}</th>
            <th scope="col">Orders</th>
            {hasPrevious ? <th scope="col">{previousLabel}</th> : null}
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <th scope="row">{p.label}</th>
              <td>{formatValue(p.value)}</td>
              <td>{p.orders}</td>
              {hasPrevious ? <td>{formatValue(p.previous ?? 0)}</td> : null}
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bar list                                                             */
/* ------------------------------------------------------------------ */

export type BarRow = { key: string; label: string; value: number; display: ReactNode; meta?: ReactNode; href?: string };

/**
 * Horizontal bars (or a ranked list with a thin share bar when `ranked`).
 * Bars grow from zero on first paint, staggered 30ms.
 */
export function BarList({ rows, label, ranked = false }: { rows: readonly BarRow[]; label: string; ranked?: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  const total = rows.reduce((sum, r) => sum + r.value, 0) || 1;
  return (
    <div role="img" aria-label={label}>
      <ol className="flex flex-col gap-3" aria-hidden="true">
        {rows.map((row, index) => {
          const pct = ranked ? (row.value / total) * 100 : (row.value / max) * 100;
          const content = (
            <>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="flex min-w-0 items-baseline gap-2">
                  {ranked ? <span className="w-4 shrink-0 text-xs tabular-nums text-muted-foreground">{index + 1}</span> : null}
                  <span className="truncate text-foreground">{row.label}</span>
                </span>
                <span className="shrink-0 font-medium tabular-nums text-foreground">{row.display}</span>
              </div>
              <div className={`mt-1.5 overflow-hidden rounded-full bg-foreground/[0.06] ${ranked ? "ml-6 h-[3px]" : "h-2"}`}>
                <div
                  className={`h-full origin-left rounded-full motion-safe:animate-[qe-grow_400ms_ease-out_both] ${ranked ? "bg-foreground/50" : "bg-foreground/70"}`}
                  style={{ width: `${Math.max(2, pct)}%`, animationDelay: `${index * 30}ms` }}
                />
              </div>
              {row.meta ? <div className={`mt-1 text-xs text-muted-foreground ${ranked ? "ml-6" : ""}`}>{row.meta}</div> : null}
            </>
          );
          return (
            <li key={row.key}>
              {row.href ? (
                <Link href={row.href} tabIndex={-1} className="block rounded-md hover:opacity-80">
                  {content}
                </Link>
              ) : (
                content
              )}
            </li>
          );
        })}
      </ol>
      <div className="sr-only">
        <table>
        <caption>{label}</caption>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key}>
              <th scope="row">{row.label}</th>
              <td>{row.display}</td>
            </tr>
          ))}
        </tbody>
      </table>
      </div>
    </div>
  );
}
