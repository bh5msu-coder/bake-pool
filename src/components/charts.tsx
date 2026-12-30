"use client";
// Small SVG/HTML chart kit following the dataviz rules: thin marks, hairline grid,
// one axis, every line labelled at its end (no legend), hover tooltips that
// never gate a value (every chart has a table view), text in ink tokens only.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { colorOf, cvar } from "@/lib/players";
import { fmtPct, fmtRec, type Rec } from "@/lib/scoring";
import { TableWrap, useHop } from "./ui";

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    if (!ref.current) return;
    const ro = new ResizeObserver(([e]) => {
      const w = Math.round(e.contentRect.width), h = Math.round(e.contentRect.height);
      setSize((s) => (s.w === w && s.h === h ? s : { w, h }));
    });
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, []);
  return [ref, size.w, size.h] as const;
}
/** Tallest a line chart grows when its card is stretched by a taller neighbour. */
const MAX_H = 440;

export function ChartCard({ title, sub, legend, table, extra, children, className = "" }: {
  title: string; sub?: string; legend?: ReactNode; extra?: ReactNode; table: ReactNode; children: ReactNode; className?: string;
}) {
  const [view, setView] = useState<"chart" | "table">("chart");
  const hop = useHop<HTMLDivElement>();
  return (
    <figure className={`chart-card ${className}`}>
      <div className="chart-head">
        <div><h3>{title}</h3>{sub && <p>{sub}</p>}</div>
        {extra}
        <div ref={hop} className="toggle" role="group" aria-label={`${title} view`}>
          <button aria-pressed={view === "chart"} onClick={() => setView("chart")}>Chart</button>
          <button aria-pressed={view === "table"} onClick={() => setView("table")}>Table</button>
        </div>
      </div>
      {view === "chart" ? (<>{legend}{children}</>) : <TableWrap label={`${title} table`}>{table}</TableWrap>}
    </figure>
  );
}

export function Legend({ items }: { items: { id: string; name: string }[] }) {
  return (
    <div className="legend">
      {items.map((s) => <span key={s.id}><i className="key" style={cvar(s.id)} />{s.name}</span>)}
    </div>
  );
}

/** Clean tick values covering [min, max]. */
function ticks(min: number, max: number, target = 5) {
  const span = Math.max(1, max - min);
  const raw = span / target;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= target) ?? 10 * mag;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step;
  const out: number[] = [];
  for (let v = lo; v <= hi + step / 2; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export interface LineSeries { id: string; name: string; values: number[] }

/** Multi-series line chart on one axis with a zero baseline, crosshair and tooltip. */
export function LineChart({ labels, series, highlight = [], format = (v) => `${v > 0 ? "+" : ""}${v}`, height = 260 }: {
  labels: string[]; series: LineSeries[]; highlight?: string[]; format?(v: number): string; height?: number;
}) {
  const [ref, width, avail] = useSize<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const all = series.flatMap((s) => s.values);
  const yt = ticks(Math.min(0, ...all), Math.max(0, ...all));
  // Every line is named at its end (no legend to match colours against), so leave room for the longest label.
  const endChars = Math.max(0, ...series.map((s) => `${s.name} ${format(s.values.at(-1) ?? 0)}`.length));
  const m = { t: 12, r: Math.max(72, endChars * 7 + 34), b: 28, l: 36 };
  // The box is at least `height` tall; when the card is stretched it is taller, and the chart uses that room.
  const W = Math.max(width, 280), H = Math.min(MAX_H, Math.max(height, avail));
  const iw = W - m.l - m.r, ih = H - m.t - m.b;
  const x = (i: number) => m.l + (labels.length < 2 ? iw / 2 : (i / (labels.length - 1)) * iw);
  const y = (v: number) => m.t + ih - ((v - yt[0]) / (yt.at(-1)! - yt[0] || 1)) * ih;
  const path = (vals: number[]) => vals.map((v, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join("");
  const last = labels.length - 1;
  // Show only as many x labels as fit side by side at the chart's real width.
  const xFit = Math.max(2, Math.floor(iw / (Math.max(2, ...labels.map((l) => l.length)) * 7 + 10)));
  const xEvery = Math.max(1, Math.ceil(labels.length / xFit));
  // Draw highlighted series last so they sit on top.
  const ordered = [...series].sort((a, b) => Number(highlight.includes(a.id)) - Number(highlight.includes(b.id)));

  // End labels for every series, in value order, nudged apart so they never collide.
  const ends = series.map((s) => ({ s, y: y(s.values[last]) })).sort((a, b) => a.y - b.y);
  for (let i = 1; i < ends.length; i++) if (ends[i].y - ends[i - 1].y < 15) ends[i].y = ends[i - 1].y + 15;

  function onMove(e: React.PointerEvent<SVGRectElement>) {
    const box = e.currentTarget.getBoundingClientRect();
    const px = ((e.clientX - box.left) / box.width) * iw;
    setHover(Math.max(0, Math.min(last, Math.round((px / iw) * last))));
  }

  return (
    <div className="viz fill" ref={ref} style={{ "--viz-min": `${height}px` } as CSSProperties}>
      {width > 0 && (
        <svg viewBox={`0 0 ${W} ${H}`} height={H} role="img" aria-label={`Line chart: ${series.map((s) => `${s.name} ${format(s.values[last])}`).join(", ")}`}>
          {yt.map((v) => (
            <g key={v}>
              <line className={v === 0 ? "baseline" : "gridline"} x1={m.l} x2={W - m.r} y1={y(v)} y2={y(v)} />
              <text className="tick" x={m.l - 8} y={y(v) + 4} textAnchor="end">{format(v)}</text>
            </g>
          ))}
          {labels.map((l, i) => (
            ((i % xEvery === 0 && last - i >= xEvery / 2) || i === last) &&
            <text key={l} className="tick" x={x(i)} y={H - 8} textAnchor="middle">{l}</text>
          ))}
          {hover !== null && <line className="cross" x1={x(hover)} x2={x(hover)} y1={m.t} y2={m.t + ih} />}
          {ordered.map((s) => {
            const hi = highlight.length === 0 || highlight.includes(s.id);
            return (
              <g key={s.id} className="series" style={{ opacity: hi ? 1 : 0.55 }}>
                <path className="line" pathLength={1} d={path(s.values)} fill="none" stroke={colorOf(s.id)} strokeWidth={s.id === "entry" ? 2.5 : 2} strokeLinejoin="round" strokeLinecap="round" />
                <circle className="pt" cx={x(hover ?? last)} cy={y(s.values[hover ?? last])} r={4} fill={colorOf(s.id)} stroke="var(--surface)" strokeWidth={2} />
              </g>
            );
          })}
          {ends.map(({ s, y: ly }) => (
            <g key={s.id} className="end">
              {/* Name in ink beside a swatch of the line's colour: amber and green lines are too light to be text. */}
              <rect className="sw" x={W - m.r + 10} y={ly - 2} width={10} height={4} fill={colorOf(s.id)} />
              <text className="lbl" x={W - m.r + 24} y={ly + 4}>{s.name} {format(s.values[last])}</text>
            </g>
          ))}
          <rect x={m.l} y={m.t} width={iw} height={ih} fill="transparent" style={{ touchAction: "pan-y" }}
            onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={() => setHover(null)} />
        </svg>
      )}
      {hover !== null && width > 0 && (
        <div className="tip" style={{
          left: `${(x(hover) / W) * 100}%`, top: m.t + 4,
          transform: x(hover) / W > 0.55 ? "translate(calc(-100% - 12px), 0)" : "translate(12px, 0)",
        }}>
          <b>{labels[hover]}</b>
          {[...series].sort((a, b) => b.values[hover] - a.values[hover]).map((s) => (
            <div className="r" key={s.id}><i className="dot" style={cvar(s.id)} /><span>{s.name}</span><span>{format(s.values[hover])}</span></div>
          ))}
        </div>
      )}
    </div>
  );
}

export interface HeatRow { id: string; name: string; cells: { rec: Rec | null; pct: number | null }[] }

/** Heat around .500: red (hot) above, blue (cold) below, grey at even. Saturates at ±.250. */
function heatStyle(p: number | null): CSSProperties {
  if (p === null) return {};
  const t = Math.max(-1, Math.min(1, (p - 0.5) / 0.25));
  // Heat: red (hot) for better, blue (cold) for worse.
  const pole = t >= 0 ? "var(--heat-hot)" : "var(--heat-cold)";
  const amt = Math.round(Math.abs(t) * 100);
  return { background: `color-mix(in oklab, ${pole} ${amt}%, var(--div-mid))`, color: Math.abs(t) > 0.8 ? "var(--heat-on-high)" : Math.abs(t) > 0.55 ? "var(--heat-on-mid)" : "var(--ink)" };
}

/** Splits a heat grid's columns into blocks that each fit the card, so a wide grid stacks under itself instead of
 *  scrolling sideways. A column is never narrower than a thumb (44px) or than the longest word in its heading. */
function heatBlocks(labels: string[], width: number, rowHead: number, minCol: number) {
  const narrow = width > 0 && width < 520;
  const head = narrow ? Math.min(rowHead, 104) : rowHead;
  // A cell that holds two records needs its full width; a single figure only needs the thumb.
  const base = narrow && minCol <= 64 ? 44 : minCol;
  const need = labels.map((l) => Math.max(base, Math.ceil(Math.max(...l.split(" ").map((x) => x.length)) * 6.8) + 4));
  const fits = (from: number, to: number) => head + need.slice(from, to).reduce((a, b) => a + b + 2, 0) <= width;
  const all: [number, number][] = [[0, labels.length]];
  if (!width || fits(0, labels.length)) return { head, need, blocks: all, narrow };
  // Fill each block as far as it goes, then even the blocks out if the even split also fits.
  const greedy: [number, number][] = [];
  for (let i = 0; i < labels.length;) { let j = i + 1; while (j < labels.length && fits(i, j + 1)) j++; greedy.push([i, j]); i = j; }
  const size = Math.ceil(labels.length / greedy.length);
  const even: [number, number][] = greedy.map((_, b) => [b * size, Math.min(labels.length, (b + 1) * size)]);
  const ok = even.every(([a, b]) => b > a && fits(a, b));
  return { head, need, blocks: ok ? even : greedy, narrow };
}
const heatCols = (head: number, need: number[], a: number, b: number) => `${head}px ${need.slice(a, b).map((n) => `minmax(${n}px, 1fr)`).join(" ")}`;

/** `thinBelow`: cells with fewer decided games than this are hatched as a small sample (0 = off). */
export function Heatmap({ cols, rows, rowHead = 92, minCol = 52, thinBelow = 0 }: { cols: string[]; rows: HeatRow[]; rowHead?: number; minCol?: number; thinBelow?: number }) {
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [box, width] = useSize<HTMLDivElement>();
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 4000); return () => clearTimeout(t); }, [tip]);
  const show = (e: React.SyntheticEvent<HTMLElement>, text: string) => {
    const b = box.current!.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect();
    setTip({ x: r.left - b.left + r.width / 2, y: r.top - b.top, text });
  };
  const { head, need, blocks, narrow } = heatBlocks(cols, width, rowHead, minCol);
  return (
    <div className="viz" ref={box} onPointerLeave={() => setTip(null)}>
      <div className={`heat-blocks${narrow ? " narrow" : ""}`}>
        {blocks.map(([a, b]) => (
          <div key={a} className="heat" style={{ gridTemplateColumns: heatCols(head, need, a, b) }}>
            <span />
            {cols.slice(a, b).map((c) => <span key={c} className="hd">{c}</span>)}
            {rows.map((r) => (<RowCells key={r.id} r={r} cols={cols} from={a} to={b} show={show} thinBelow={thinBelow} />))}
          </div>
        ))}
      </div>
      <div className="scale" aria-hidden><span>25%</span><i /><span>75%</span><span className="note">win rate · red = hot · blue = cold · grey = 50%{thinBelow ? ` · hatched = under ${thinBelow} games` : ""}</span></div>
      {tip && <div className="tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}

function RowCells({ r, cols, from, to, show, thinBelow }: { r: HeatRow; cols: string[]; from: number; to: number; show(e: React.SyntheticEvent<HTMLElement>, t: string): void; thinBelow: number }) {
  return (<>
    <span className="rh"><i className="dot" style={cvar(r.id)} />{r.name}</span>
    {r.cells.slice(from, to).map((c, k) => {
      const i = from + k;
      const text = `${r.name} · ${cols[i]}: ${c.rec ? `${fmtRec(c.rec)} (${fmtPct(c.rec)})` : "—"}`;
      const thin = !!c.rec && c.rec.w + c.rec.l < thinBelow;
      return c.pct === null ? (
        <span key={i} className="hc empty" aria-label={text}>—</span>
      ) : (
        <button key={i} className={`hc${thin ? " thin" : ""}`} style={heatStyle(c.pct)} aria-label={thin ? `${text} · small sample` : text}
          onPointerEnter={(e) => show(e, text)} onFocus={(e) => show(e, text)} onClick={(e) => show(e, text)}>
          {Math.round(c.pct * 100)}%
        </button>
      );
    })}
  </>);
}

/** Win-% gap in points: red (hot) when the row picker did better, blue (cold) when worse, grey at even. Full colour at ±15 pts. */
function diffStyle(d: number): CSSProperties {
  const t = Math.max(-1, Math.min(1, d / 15));
  // Heat: red (hot) for better, blue (cold) for worse.
  const pole = t >= 0 ? "var(--heat-hot)" : "var(--heat-cold)";
  const amt = Math.round(Math.abs(t) * 100);
  return { background: `color-mix(in oklab, ${pole} ${amt}%, var(--div-mid))`, color: Math.abs(t) > 0.8 ? "var(--heat-on-high)" : Math.abs(t) > 0.55 ? "var(--heat-on-mid)" : "var(--ink)" };
}
const signed = (d: number) => (d > 0 ? `+${d}` : d < 0 ? `−${-d}` : "0");

export interface DiffRow { id: string; name: string; cells: { a: Rec; b: Rec; diff: number | null }[] }

/** Heatmap of one picker's win-% gap against each column (another player, the entry, the majority). */
/**
 * `mode` "pct" shows the win-% gap in points; "rec" shows both records (W-L-T) in the cell. The colour is the
 * win-% gap either way.
 */
export function DiffHeatmap({ who, cols, rows, rowHead = 128, minCol = 60, mode = "pct" }: {
  who: string; cols: string[]; rows: DiffRow[]; rowHead?: number; minCol?: number; mode?: "pct" | "rec";
}) {
  if (mode === "rec") minCol = Math.max(minCol, 78);
  const [tip, setTip] = useState<{ x: number; y: number; text: string } | null>(null);
  const [box, width] = useSize<HTMLDivElement>();
  useEffect(() => { if (!tip) return; const t = setTimeout(() => setTip(null), 4000); return () => clearTimeout(t); }, [tip]);
  const show = (e: React.SyntheticEvent<HTMLElement>, text: string) => {
    const b = box.current!.getBoundingClientRect(), r = e.currentTarget.getBoundingClientRect();
    setTip({ x: r.left - b.left + r.width / 2, y: r.top - b.top, text });
  };
  const { head, need, blocks, narrow } = heatBlocks(cols.map((c) => `vs ${c}`), width, rowHead, minCol);
  return (
    <div className="viz" ref={box} onPointerLeave={() => setTip(null)}>
      <div className={`heat-blocks${narrow ? " narrow" : ""}`}>
        {blocks.map(([from, to]) => (
          <div key={from} className="heat" style={{ gridTemplateColumns: heatCols(head, need, from, to) }}>
            <span />
            {cols.slice(from, to).map((c) => <span key={c} className="hd">vs {c}</span>)}
            {rows.map((r) => (<Fragment key={r.id}>
              <span className="rh">{r.name}</span>
              {r.cells.slice(from, to).map((c, k) => {
                const i = from + k;
                const text = `${r.name}: ${who} ${fmtRec(c.a)} (${fmtPct(c.a)}) · ${cols[i]} ${fmtRec(c.b)} (${fmtPct(c.b)})`
                  + (c.diff === null ? "" : ` · ${signed(c.diff)} pts`);
                return c.diff === null ? <span key={i} className="hc empty" aria-label={text}>—</span> : (
                  <button key={i} className={`hc${mode === "rec" ? " rec2" : ""}`} style={diffStyle(c.diff)} aria-label={text}
                    onPointerEnter={(e) => show(e, text)} onFocus={(e) => show(e, text)} onClick={(e) => show(e, text)}>
                    {mode === "rec" ? <><b>{fmtRec(c.a)}</b><small>vs {fmtRec(c.b)}</small></> : signed(c.diff)}
                  </button>
                );
              })}
            </Fragment>))}
          </div>
        ))}
      </div>
      <div className="scale" aria-hidden><span>−15</span><i /><span>+15</span><span className="note">{mode === "rec" ? "colour = win-% gap" : "win-% points"} · red = {who} better · blue = worse · grey = even</span></div>
      {tip && <div className="tip" style={{ left: tip.x, top: tip.y }}>{tip.text}</div>}
    </div>
  );
}

export function DiffTable({ who, cols, rows }: { who: string; cols: string[]; rows: DiffRow[] }) {
  return (
    <table className="grid">
      <thead><tr><th />{cols.map((c) => <th key={c}>{who} vs {c}</th>)}</tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}><td>{r.name}</td>{r.cells.map((c, i) => <td key={i}>{fmtRec(c.a)} vs {fmtRec(c.b)}{c.diff === null ? "" : ` (${signed(c.diff)})`}</td>)}</tr>
      ))}</tbody>
    </table>
  );
}

export function HeatTable({ cols, rows }: { cols: string[]; rows: HeatRow[] }) {
  return (
    <table className="grid">
      <thead><tr><th>Picker</th>{cols.map((c) => <th key={c}>{c}</th>)}</tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.id}><td>{r.name}</td>{r.cells.map((c, i) => <td key={i}>{c.rec ? `${fmtRec(c.rec)}` : "—"}</td>)}</tr>
      ))}</tbody>
    </table>
  );
}

/** Horizontal win-% bars from a 0 baseline, with a .500 reference. One colour unless items carry identity. */
/** `mark`: an extra dashed reference, e.g. the 52.4% you need at −110.
 *  `diverge`: bars grow left/right from .500 instead of from 0, full width at ±`diverge` (e.g. 0.15 = 35%–65%). */
export function WinBars({ items, mark, diverge }: {
  items: { id: string; label: string; sub?: string; rec: Rec; pct: number | null; color?: string }[]; mark?: { at: number; label: string }; diverge?: number;
}) {
  const pos = (v: number) => (diverge ? 50 + Math.max(-1, Math.min(1, (v - 0.5) / diverge)) * 50 : v * 100);
  return (
    <div className="bars">
      {items.map((it) => {
        const v = it.pct ?? 0.5;
        const fill: CSSProperties = diverge
          ? { position: "absolute", top: 0, height: "100%", left: `${Math.min(50, pos(v))}%`, width: `${Math.abs(pos(v) - 50)}%`, borderRadius: v >= 0.5 ? "0 var(--r-sm) var(--r-sm) 0" : "var(--r-sm) 0 0 var(--r-sm)" }
          : { width: `${(it.pct ?? 0) * 100}%` };
        return (
          <div className="b" key={it.id} title={`${it.label}: ${fmtRec(it.rec)} (${fmtPct(it.rec)})`}>
            <span>{it.label}{it.sub && <span className="sub">{it.sub}</span>}</span>
            <span className="track">
              <span className="mid" aria-hidden />
              {mark && <span className="mark" style={{ left: `${pos(mark.at)}%` }} aria-hidden />}
              <span className="fill" style={{ ...fill, ["--c" as string]: it.color ?? "var(--accent)" } as CSSProperties} />
            </span>
            <span className="v">{fmtPct(it.rec)}<span className="sub">{fmtRec(it.rec)}</span></span>
          </div>
        );
      })}
      <div className="b axis" aria-hidden>
        <span /><span className="ticks">
          {diverge && !mark && <span style={{ left: 0 }}>{Math.round((0.5 - diverge) * 100)}%</span>}
          <span className={mark ? "before" : "centre"}>.500</span>
          {mark && <span className="after" style={{ left: `min(${pos(mark.at)}%, calc(100% - ${mark.label.length + 2}ch))` }}>{mark.label}</span>}
          {diverge && !mark && <span style={{ right: 0 }}>{Math.round((0.5 + diverge) * 100)}%</span>}
        </span><span />
      </div>
    </div>
  );
}
