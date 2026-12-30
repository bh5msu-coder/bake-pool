"use client";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { colorOf } from "@/lib/players";
import { IconChevronDown, IconChevronLeft, IconChevronRight, IconElim, IconLeague, IconPool, IconWeek, IconStats } from "./icons";
import { useApp, type Tab } from "./store";

export function Header({ title, sub, right, strip, onTitle, score }: {
  title: string; sub?: string; right?: ReactNode; strip?: ReactNode; onTitle?(): void; score?: ReactNode;
}) {
  const { season, me, setMenu, online, live } = useApp();
  const p = season.players.find((x) => x.id === me);
  return (
    <header className="top">
      <div className="wrap bar">
        <h1>{onTitle ? <button className="titlebtn" onClick={onTitle} aria-label={`${title}, choose week`}>{title}<IconChevronDown className="icon" /></button> : title}{sub && <small>{sub}</small>}</h1>
        {score}
        {live && online && <span className="conn" title="Live updates on"><i /><span>Live</span></span>}
        {right}
        <button className="avatar" style={{ "--who": colorOf(me) } as CSSProperties} onClick={() => setMenu(true)} aria-label="Menu">
          {p?.initial ?? "?"}
        </button>
      </div>
      {strip}
      {!online && <div className="offline" role="status">Offline · showing the last update. Picks can&apos;t be saved right now.</div>}
    </header>
  );
}

/** Previous / next week arrows, shared by the Week and Eliminator screens. */
export function WeekNav() {
  const { season, weekIdx, setWeekIdx } = useApp();
  return (
    <div className="wknav">
      <button className="iconbtn" disabled={weekIdx <= 0} onClick={() => setWeekIdx(weekIdx - 1)} aria-label="Previous week"><IconChevronLeft className="icon" /></button>
      <button className="iconbtn" disabled={weekIdx >= season.weeks.length - 1} onClick={() => setWeekIdx(weekIdx + 1)} aria-label="Next week"><IconChevronRight className="icon" /></button>
    </div>
  );
}

/** Selection hop: the marker behind a segmented control's active button slides to the new choice.
 *  The content still switches at once; only the marker moves. Without this hook the active button is simply filled. */
export function useHop<T extends HTMLElement>() {
  // A callback ref, so a control that mounts late (after a skeleton) still gets its marker.
  const [el, ref] = useState<T | null>(null);
  useEffect(() => {
    if (!el) return;
    const place = () => {
      const on = el.querySelector<HTMLElement>('[aria-selected="true"], [aria-pressed="true"], [aria-current="page"]');
      if (!on) { delete el.dataset.hop; return; }
      el.style.setProperty("--hop-x", `${on.offsetLeft}px`);
      el.style.setProperty("--hop-w", `${on.offsetWidth}px`);
      el.style.setProperty("--hop-y", `${on.offsetTop}px`);
      el.style.setProperty("--hop-h", `${on.offsetHeight}px`);
      // The first placement lands without moving; later ones slide.
      if (!el.dataset.hop) { el.dataset.hop = "set"; requestAnimationFrame(() => { if (el.dataset.hop) el.dataset.hop = "live"; }); }
    };
    place();
    const size = new ResizeObserver(place);
    size.observe(el);
    const pick = new MutationObserver(place);
    pick.observe(el, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-selected", "aria-pressed", "aria-current"] });
    return () => { size.disconnect(); pick.disconnect(); };
  }, [el]);
  return ref;
}

/** True while the element's content is wider than the element. `attr` is the data attribute the caller renders
 *  when this is true (it changes the layout so the content fits); it is lifted for the measurement, so the answer
 *  is always about the full layout. Nothing on the site scrolls sideways: what is too wide changes shape instead. */
export function useTooWide<T extends HTMLElement>(attr: string) {
  const [el, ref] = useState<T | null>(null);
  const [wide, setWide] = useState(false);
  useLayoutEffect(() => {
    if (!el) return;
    let last = -1;
    const measure = () => {
      const had = el.hasAttribute(attr);
      if (had) el.removeAttribute(attr);
      const over = el.scrollWidth > el.clientWidth + 1;
      if (had) el.setAttribute(attr, "");
      setWide(over);
    };
    measure();
    const size = new ResizeObserver(() => { if (el.clientWidth !== last) { last = el.clientWidth; measure(); } });
    size.observe(el);
    // Rows and columns arrive late (a filter, a new week), so measure again when the content changes.
    const rows = new MutationObserver(measure);
    rows.observe(el, { subtree: true, childList: true });
    return () => { size.disconnect(); rows.disconnect(); };
  }, [el, attr]);
  return [ref, wide] as const;
}

/** A data table's frame. A table that fits is a table. One that is too wide for its card is shown as a list instead:
 *  each row becomes a block, its first cell the heading and every other cell a labelled value. */
export function TableWrap({ label, children }: { label: string; children: ReactNode }) {
  const [ref, stack] = useTooWide<HTMLDivElement>("data-stack");
  const box = useRef<HTMLDivElement | null>(null);
  // Each value carries its column's name, and the roles a table loses when it stops being laid out as one.
  useLayoutEffect(() => {
    const t = box.current?.querySelector("table");
    if (!t) return;
    const heads = [...t.querySelectorAll("thead th")].map((h) => h.textContent?.trim() ?? "");
    const role = (sel: string, r: string) => t.querySelectorAll(sel).forEach((n) => (stack ? n.setAttribute("role", r) : n.removeAttribute("role")));
    if (stack) t.setAttribute("role", "table"); else t.removeAttribute("role");
    role("thead, tbody", "rowgroup"); role("tr", "row"); role("thead th", "columnheader"); role("tbody td", "cell");
    if (stack) t.querySelectorAll("tbody tr").forEach((tr) => [...tr.children].forEach((td, i) => td.setAttribute("data-th", heads[i] ?? "")));
  });
  return (
    <div ref={(n) => { box.current = n; ref(n); }} className="tablewrap" data-stack={stack ? "" : undefined} role="region" aria-label={label}>
      {children}
    </div>
  );
}

type SheetState = { sheet?: number } | null;

export function Sheet({ title, onClose, children, action }: { title: string; onClose(): void; children: ReactNode; action?: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;
  // An open sheet is a step in the phone's history, so the back swipe closes it instead of leaving the app.
  const depth = useRef(0);
  const leaving = useRef<number | undefined>(undefined);
  useEffect(() => {
    window.clearTimeout(leaving.current);
    if (!depth.current) {
      depth.current = ((window.history.state as SheetState)?.sheet ?? 0) + 1;
      window.history.pushState({ sheet: depth.current }, "");
    }
    const onPop = () => { if (((window.history.state as SheetState)?.sheet ?? 0) < depth.current) close.current(); };
    window.addEventListener("popstate", onPop);
    return () => {
      window.removeEventListener("popstate", onPop);
      // Closed with a button rather than the back swipe: take the sheet's step back out of the history.
      leaving.current = window.setTimeout(() => {
        if ((window.history.state as SheetState)?.sheet === depth.current) window.history.back();
      }, 0);
    };
  }, []);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close.current();
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { document.removeEventListener("keydown", onKey); document.body.style.overflow = ""; prev?.focus(); };
  }, []);
  return (<>
    <div className="scrim" onClick={onClose} />
    <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
      <div className="grab mob-only" />
      <div className="wrap sheet-body">
        <div className="sh"><h3>{title}</h3><div className="row">{action}<button className="link" onClick={onClose}>Done</button></div></div>
        {children}
      </div>
    </div>
  </>);
}

/** "Are you sure?" as a sheet in the app's own style, instead of the browser's pop-up. */
export function ConfirmSheet({ title, body, yes, danger, onYes, onClose }: {
  title: string; body: string; yes: string; danger?: boolean; onYes(): void; onClose(): void;
}) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="confirm-body">{body}</p>
      <div className="stack">
        <button className={`cta${danger ? " danger" : ""}`} onClick={() => { onClose(); onYes(); }}>{yes}</button>
        <button className="cta ghost" onClick={onClose}>Cancel</button>
      </div>
    </Sheet>
  );
}

/** Grey shimmering blocks shaped like the screen that's loading. */
/** One screen. For a moment after a section opens it carries `data-enter`, which lets the figures and panels settle in
 *  (desktop only, see screens.css). Sub-views opened later inside the screen appear at once. */
export function ScreenFrame({ children }: { children: ReactNode }) {
  const [fresh, setFresh] = useState(true);
  useEffect(() => {
    const t = window.setTimeout(() => setFresh(false), 400);
    return () => window.clearTimeout(t);
  }, []);
  return <div className="screen" data-enter={fresh ? "" : undefined}>{children}</div>;
}

export function Skeleton({ rows = 5, hero = false }: { rows?: number; hero?: boolean }) {
  return (
    <div className="skel" aria-busy="true" aria-label="Loading">
      {hero && <div className="sk sk-hero" />}
      {Array.from({ length: rows }, (_, i) => <div key={i} className="sk sk-row" />)}
    </div>
  );
}

// id, short label (phone bar and tablet rail), long label (desktop sidebar), icon
const TABS: [Tab, string, string, typeof IconWeek][] = [
  ["week", "Week", "This week's picks", IconWeek],
  ["pool", "Pool", "Standings & money", IconPool],
  ["elim", "Elim", "Eliminator", IconElim],
  ["league", "League", "The Pool league", IconLeague],
  ["stats", "Stats", "Stats & every game", IconStats],
];

function go(setTab: (t: Tab) => void, t: Tab) {
  setTab(t);
  window.scrollTo({ top: 0 });
}

/** Bottom navigation bar on phones. */
export function TabBar() {
  const { tab, setTab } = useApp();
  return (
    <nav className="tabs" aria-label="Sections">
      <div className="inner">
        {TABS.map(([t, lab, , Icon]) => (
          <button key={t} aria-current={tab === t ? "page" : undefined} onClick={() => go(setTab, t)}>
            <span className="ic"><Icon /></span><span className="lb-t">{lab}</span>
          </button>
        ))}
      </div>
    </nav>
  );
}

/** Left navigation on desktop, with a running season summary. */
export function SideNav() {
  const { season, me, tab, setTab, setMenu } = useApp();
  const p = season.players.find((x) => x.id === me);
  const hop = useHop<HTMLElement>();
  return (
    <aside className="side-nav">
      <div className="brand">B<span>ake Pool</span></div>
      <nav ref={hop} aria-label="Sections">
        {TABS.map(([t, short, lab, Icon]) => (
          <button key={t} className="item" title={lab} aria-current={tab === t ? "page" : undefined} onClick={() => go(setTab, t)}>
            <Icon /><span>{short}</span>
          </button>
        ))}
      </nav>
      <button className="me" onClick={() => setMenu(true)} aria-label={`Menu for ${p?.name ?? "you"}`}>
        <span className="avatar" style={{ "--who": colorOf(me) } as CSSProperties}>{p?.initial}</span><span className="nm">{p?.name}</span>
      </button>
    </aside>
  );
}
