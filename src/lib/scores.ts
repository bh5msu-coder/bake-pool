// Live scores from ESPN's public scoreboard feed, matched to the pool's games,
// and the against-the-spread maths. Parsing and matching are pure (tested);
// only fetchScoreboard touches the network.
import type { Game } from "./scoring";

export type League = "NFL" | "NCAA";
export interface ScoreTeam { names: string[]; score: number | null; id?: string; record?: string | null }
export interface ScoreEvent {
  id: string; league: League; date: string;
  state: "pre" | "in" | "post"; detail: string; completed: boolean;
  home: ScoreTeam; away: ScoreTeam;
}

const URL: Record<League, string> = {
  NFL: "https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard",
  NCAA: "https://site.api.espn.com/apis/site/v2/sports/football/college-football/scoreboard",
};

/* eslint-disable @typescript-eslint/no-explicit-any */
export function parseScoreboard(json: any, league: League): ScoreEvent[] {
  return (json?.events ?? []).flatMap((e: any): ScoreEvent[] => {
    const c = e?.competitions?.[0];
    const t = c?.status?.type ?? e?.status?.type;
    const side = (h: "home" | "away"): ScoreTeam | null => {
      const x = c?.competitors?.find((k: any) => k.homeAway === h);
      if (!x?.team) return null;
      const tm = x.team;
      const score = x.score === undefined || x.score === "" ? null : Number(x.score);
      return {
        names: [tm.location, tm.shortDisplayName, tm.displayName, tm.abbreviation, tm.name].filter(Boolean),
        score: Number.isFinite(score) ? score : null,
        id: tm.id ? String(tm.id) : undefined,
        record: (x.records ?? []).find((rec: any) => rec.type === "total" || rec.name === "overall")?.summary ?? null,
      };
    };
    const home = side("home"), away = side("away");
    if (!home || !away || !t) return [];
    return [{
      id: String(e.id), league, date: e.date, home, away,
      state: t.state === "in" || t.state === "post" ? t.state : "pre",
      detail: t.shortDetail ?? t.detail ?? "", completed: !!t.completed,
    }];
  });
}
/* eslint-enable @typescript-eslint/no-explicit-any */

/** One day of a league's scoreboard (ESPN refuses date ranges). Cached briefly by Next's fetch cache. */
export async function fetchScoreboard(league: League, yyyymmdd: string, revalidate = 30): Promise<ScoreEvent[]> {
  const q = league === "NCAA" ? `?dates=${yyyymmdd}&groups=80&limit=300` : `?dates=${yyyymmdd}`;
  const res = await fetch(URL[league] + q, { next: { revalidate } } as RequestInit);
  if (!res.ok) throw new Error(`ESPN ${league} ${yyyymmdd}: ${res.status}`);
  return parseScoreboard(await res.json(), league);
}

// ---------- matching the sheet's team names to ESPN's ----------

/** NFL names as written on the sheet → ESPN abbreviation. */
const NFL_ABBR: Record<string, string> = {
  Arizona: "ARI", Atlanta: "ATL", Baltimore: "BAL", Buffalo: "BUF", Carolina: "CAR", Chicago: "CHI", Cincinnati: "CIN",
  Cleveland: "CLE", Dallas: "DAL", Denver: "DEN", Detroit: "DET", "Green Bay": "GB", Houston: "HOU", Indianapolis: "IND",
  Jacksonville: "JAX", "Kansas City": "KC", "Las Vegas": "LV", "LA Chargers": "LAC", "LA Rams": "LAR", Miami: "MIA",
  Minnesota: "MIN", "New England": "NE", "New Orleans": "NO", "NY Giants": "NYG", "NY Jets": "NYJ", Philadelphia: "PHI",
  Pittsburgh: "PIT", "San Francisco": "SF", Seattle: "SEA", "Tampa Bay": "TB", Tennessee: "TEN", Washington: "WSH",
};

/** College spellings the sheet uses that ESPN writes differently. */
const NCAA_ALIAS: Record<string, string> = {
  "Miami (FL)": "Miami", Pitt: "Pittsburgh", UNC: "North Carolina", Cal: "California", "Ole Miss": "Ole Miss",
  UConn: "UConn", "NC State": "NC State", USC: "USC", UCF: "UCF", UCLA: "UCLA", UAB: "UAB", UTSA: "UTSA", UTEP: "UTEP",
  SMU: "SMU", BYU: "BYU", TCU: "TCU", LSU: "LSU", "Central Florida": "UCF", "Appalachian State": "App State",
};

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]/g, "");

/** "UTennessee" → "Tennessee": the sheet prefixes some schools with U to tell them apart from NFL cities. */
function collegeName(sheet: string) {
  if (NCAA_ALIAS[sheet]) return NCAA_ALIAS[sheet];
  return /^U[A-Z][a-z]/.test(sheet) ? sheet.slice(1) : sheet;
}

export function teamMatches(sheetName: string, league: League, t: ScoreTeam): boolean {
  if (league === "NFL") {
    const abbr = NFL_ABBR[sheetName];
    return abbr ? t.names.includes(abbr) : t.names.some((n) => norm(n) === norm(sheetName));
  }
  const want = norm(collegeName(sheetName));
  // Location first ("Tennessee"), then the other names, exact after normalising. Exact keeps
  // "Miami" from matching "Miami (OH)" and "Texas" from matching "Texas Tech".
  return t.names.some((n) => norm(n) === want);
}

export interface Matched { event: ScoreEvent; flipped: boolean }

/** Finds the ESPN event for a pool game: both teams must match (either orientation, for neutral sites). */
export function matchGame(g: Pick<Game, "away" | "home" | "league">, events: ScoreEvent[]): Matched | null {
  // A long slate's window can reach back to an earlier meeting of the same two teams: the latest game is the slate's.
  let best: Matched | null = null;
  for (const e of events) {
    if (e.league !== g.league) continue;
    const flipped = teamMatches(g.away, g.league, e.home) && teamMatches(g.home, g.league, e.away);
    if (!flipped && !(teamMatches(g.away, g.league, e.away) && teamMatches(g.home, g.league, e.home))) continue;
    if (!best || e.date > best.event.date) best = { event: e, flipped };
  }
  return best;
}

// ---------- against the spread ----------

export interface LiveGame {
  num: number; state: ScoreEvent["state"]; detail: string; completed: boolean;
  /** Scheduled kickoff (ISO). */
  start: string;
  awayScore: number | null; homeScore: number | null;
  /** Team currently covering (or that covered), "PUSH", or null before kickoff. */
  covering: string | null;
  /** Season win-loss records from ESPN ("5-2"), and against-the-spread records ("4-3" or "4-2-1"), when known. */
  awayRec?: string | null; homeRec?: string | null;
  awayAts?: string | null; homeAts?: string | null;
}

/** Who covers given the scores: the favourite must win by more than the spread. */
export function coverer(g: Pick<Game, "away" | "home" | "fav" | "spread">, awayScore: number, homeScore: number): string {
  const favMargin = g.fav === g.home ? homeScore - awayScore : awayScore - homeScore;
  if (favMargin > g.spread) return g.fav;
  if (favMargin < g.spread) return g.fav === g.home ? g.away : g.home;
  return "PUSH";
}

export function liveFor(g: Game, m: Matched | null): LiveGame | null {
  if (!m) return null;
  const e = m.event;
  const awayScore = m.flipped ? e.home.score : e.away.score;
  const homeScore = m.flipped ? e.away.score : e.home.score;
  const started = e.state !== "pre" && awayScore !== null && homeScore !== null;
  return {
    num: g.num, state: e.state, detail: e.detail, completed: e.completed, start: e.date, awayScore, homeScore,
    awayRec: (m.flipped ? e.home : e.away).record ?? null, homeRec: (m.flipped ? e.away : e.home).record ?? null,
    covering: started ? coverer(g, awayScore!, homeScore!) : null,
  };
}

/** Final scores saved with the games themselves, in the live-score shape, so a finished game never needs ESPN again. */
export function storedFinals(games: Pick<Game, "num" | "result" | "awayScore" | "homeScore" | "kickoff">[]): LiveGame[] {
  return games.flatMap((g) => (g.result && g.awayScore != null && g.homeScore != null
    ? [{ num: g.num, state: "post" as const, detail: "Final", completed: true, start: g.kickoff ?? "", awayScore: g.awayScore, homeScore: g.homeScore, covering: g.result }]
    : []));
}

/** True when every game of a week is graded with its score and kickoff saved: the week needs nothing more from ESPN. */
export const fullyStored = (games: Pick<Game, "result" | "awayScore" | "homeScore" | "kickoff">[]) =>
  games.length > 0 && games.every((g) => g.result && g.awayScore != null && g.homeScore != null && !!g.kickoff);

/** Fetched scores, with the saved final filling in any finished game the feed left out or has not finished. */
export function withStored(fetched: LiveGame[], stored: LiveGame[]): LiveGame[] {
  const got = new Map(fetched.map((g) => [g.num, g]));
  for (const s of stored) { const f = got.get(s.num); if (!f || !f.completed || f.awayScore === null || f.homeScore === null) got.set(s.num, f ? { ...f, ...s, start: f.start || s.start } : s); }
  return [...got.values()];
}

/**
 * How many days a slate's games are spread over, counted from the day before its deadline. A numbered week is done by
 * the following Tuesday. Bowl, CFP and Playoff slates run for weeks (the 2026 bowls: Dec 15 to Jan 2), so they get six.
 */
export const slateDays = (label?: string | null) => (!label || /^Week \d+$/.test(label) ? 7 : 42);

/**
 * How many days before its deadline a slate can already have games. A numbered week has none before the day ahead of
 * its lock. A CFP or Playoff slate is one week whose lock moves forward each round, so by the final its first games
 * are five weeks behind the lock. Bowl season has one lock, so it does not look back.
 */
export const slateBack = (label?: string | null) => (slateDays(label) > 7 && !/^Bowl/i.test(label ?? "") ? 35 : 1);

/** The calendar days (Central time) to fetch for a slate: `days` days, starting `back` days before the deadline. */
export function weekDays(deadlineIso: string, days = 7, back = 1): string[] {
  const out: string[] = [];
  const start = Date.parse(deadlineIso) - back * 864e5;
  for (let i = 0; i < days; i++) {
    const d = new Date(start + i * 864e5);
    const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Chicago", year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
    out.push(parts.replace(/-/g, ""));
  }
  return [...new Set(out)];
}

/**
 * Eliminator result for the group's team once its NFL game is final: the pick was a team to LOSE, so a loss (or a
 * tie, since they didn't win) is "survived" and a win is "died". Null while the game isn't final or isn't found.
 */
export function elimOutcome(team: string, events: ScoreEvent[]): "survived" | "died" | null {
  for (const e of events) {
    if (e.league !== "NFL" || !e.completed) continue;
    const mine = teamMatches(team, "NFL", e.home) ? e.home : teamMatches(team, "NFL", e.away) ? e.away : null;
    if (!mine) continue;
    const other = mine === e.home ? e.away : e.home;
    if (mine.score === null || other.score === null) return null;
    return mine.score > other.score ? "died" : "survived";
  }
  return null;
}
