// Reads John's main pool sheet ("The Pool"): which slates are on the clock (Schedule tab) and each slate's games
// (its "<week>-Admin" tab). Pure parsing, so it can be tested without Google.
import { normLabel, type Grid, type ParsedGame } from "./sheet";

const POOL_TZ = "America/New_York"; // the Schedule tab's times are Eastern
const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

/** One row of the Schedule tab: a slate, or one round of a multi-round slate (CFP, NFL playoffs). */
export interface Slot {
  /** The app's and the entry sheet's name for the slate: "Week 15", "Bowl", "CFP", "Playoffs". */
  label: string;
  /** The tab on the pool sheet that holds the slate's games. */
  tab: string;
  /** "First Round", "Quarter Finals"… Empty for a normal week. */
  round: string;
  /** Picks open (start of that day, Eastern) and lock, as UTC ms. */
  open: number;
  due: number;
  /** Games the Schedule expects for this row. */
  games: number;
}

/** A wall-clock time in a timezone as a UTC instant. */
function zoned(y: number, m: number, d: number, h: number, min: number, tz = POOL_TZ): number {
  const guess = Date.UTC(y, m, d, h, min);
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat("en-US", { timeZone: tz, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" })
      .formatToParts(new Date(guess)).map((p) => [p.type, p.value]),
  );
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return guess - (shown - guess);
}

/** "Tue, Dec 15, 2026" (+ optional "3:00 PM") in Eastern time. */
function parseWhen(date: string, time = ""): number | null {
  const d = /([A-Za-z]{3})[a-z]*\.? (\d{1,2}), (\d{4})/.exec(date);
  if (!d) return null;
  const month = MONTHS.indexOf(d[1].toLowerCase());
  if (month < 0) return null;
  const t = /^(\d{1,2}):(\d{2})\s*([AP])M$/i.exec(time.trim());
  const hour = t ? (Number(t[1]) % 12) + (t[3].toUpperCase() === "P" ? 12 : 0) : 0;
  return zoned(Number(d[3]), month, Number(d[2]), hour, t ? Number(t[2]) : 0);
}

/** The Schedule tab's name for a slate → the app's label and the tab with its games. */
function slateOf(name: string): { label: string; tab: string } | null {
  const n = name.trim();
  if (/^\d+$/.test(n)) return { label: `Week ${n}`, tab: `${n}-Admin` };
  if (/^bowl/i.test(n)) return { label: "Bowl", tab: "B-Admin" };
  if (/^(cfb playoffs?|cfp)$/i.test(n)) return { label: "CFP", tab: "CFP-Admin" };
  if (/^(nfl )?playoffs?$/i.test(n)) return { label: normLabel("Playoffs"), tab: "P-Admin" };
  return null;
}

/**
 * Schedule tab: Week | Open | Due Date | Due Time (EST) | First Game | Last Game | NFL | NCAA | TOTAL | Notes.
 * A row with no week name is another round of the slate above it.
 */
export function parseSchedule(grid: Grid): Slot[] {
  const out: Slot[] = [];
  let slate: { label: string; tab: string } | null = null;
  for (const row of grid) {
    const cell = (c: number) => (row[c] ?? "").trim();
    const open = parseWhen(cell(1)), due = parseWhen(cell(2), cell(3));
    if (open === null || due === null) continue;
    if (cell(0)) slate = slateOf(cell(0));
    if (!slate) continue;
    out.push({ ...slate, round: cell(0) && /^\d+$/.test(cell(0)) ? "" : cell(9), open, due, games: parseInt(cell(8), 10) || 0 });
  }
  return out;
}

/** Slates whose picks are open now: one row per slate (the round on the clock). */
export function openSlots(slots: Slot[], now: number): Slot[] {
  const seen = new Set<string>();
  return slots.filter((s) => s.open <= now && now < s.due && !seen.has(s.label) && seen.add(s.label));
}

/** Team List tab: full name in column A, the short name the pool prints in column D ("San Francisco" → "SF"). */
export function parseTeamList(grid: Grid): Map<string, string> {
  const out = new Map<string, string>();
  for (const row of grid) {
    const name = (row[0] ?? "").trim(), abbr = (row[3] ?? "").trim();
    if (name && abbr && name !== abbr && /^\d+$/.test((row[2] ?? "").trim())) out.set(name, abbr);
  }
  return out;
}

const ROWS = { away: "Away", home: "Home", fav: "Favorite", line: "Line", league: "NCAA/NFL" } as const;

/**
 * A slate's Admin tab: one game per column from column D, in rows named in column A (Away, Home, Favorite, Line,
 * NCAA/NFL). Games stop at the first empty or broken ("#REF!") column. The line is printed the way the entry sheet
 * shows it: the favourite's short name and the spread ("SF -10.5").
 */
export function parseAdmin(grid: Grid, abbr: Map<string, string> = new Map()): ParsedGame[] {
  const at = (name: string) => grid.findIndex((r) => (r[0] ?? "").trim() === name);
  const r = { away: at(ROWS.away), home: at(ROWS.home), fav: at(ROWS.fav), line: at(ROWS.line), league: at(ROWS.league) };
  if (r.away < 0 || r.home < 0 || r.line < 0) return [];
  const cell = (row: number, c: number) => (row < 0 ? "" : (grid[row]?.[c] ?? "").trim());
  const games: ParsedGame[] = [];
  for (let c = 3; ; c++) {
    const away = cell(r.away, c), home = cell(r.home, c);
    if (!away || !home || away.startsWith("#") || home.startsWith("#")) break;
    const favCell = cell(r.fav, c);
    const fav = favCell === away || favCell === home ? favCell : "";
    const spread = Math.abs(parseFloat(cell(r.line, c)));
    const lg = cell(r.league, c);
    const problem = !fav ? "Can't tell which team is favoured" : !Number.isFinite(spread) ? "No spread" : undefined;
    games.push({
      num: games.length + 1, league: lg === "NFL" ? "NFL" : "NCAA", away, home, fav: fav || home,
      spread: Number.isFinite(spread) ? spread : 0,
      line: fav && Number.isFinite(spread) ? `${abbr.get(fav) ?? fav} -${spread}` : "", problem,
    });
  }
  return games;
}
