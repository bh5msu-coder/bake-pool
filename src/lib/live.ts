import "server-only";
// Live scores for a week, and the job that records finished games as results.
import type { SupabaseClient } from "@supabase/supabase-js";
import { pushDue } from "./push";
import type { FinalGame } from "./resultNotes";
import { elimTeam, type Game } from "./scoring";
import { elimOutcome, fetchScoreboard, liveFor, matchGame, slateBack, slateDays, weekDays, type League, type LiveGame, type ScoreEvent } from "./scores";

/** True for a scoreboard day (yyyymmdd) from three days ago through tomorrow: the only days whose scores can still change. */
export const isRecentDay = (yyyymmdd: string, now: number) => {
  const day = Date.UTC(+yyyymmdd.slice(0, 4), +yyyymmdd.slice(4, 6) - 1, +yyyymmdd.slice(6, 8));
  return day - now <= 1.5 * 864e5 && now - day <= 3.5 * 864e5;
};

/**
 * ESPN's scoreboards for a slate's days. A numbered week is 7 days, all fetched fresh. A Bowl, CFP or Playoff slate is
 * 42 days: grading (revalidate 0) only asks for the recent days, and the live view keeps the other days for an hour.
 */
async function eventsFor(games: Pick<Game, "league">[], deadline: string, revalidate: number, label?: string | null, now = Date.now()) {
  const leagues = [...new Set(games.map((g) => g.league))] as League[];
  const span = slateDays(label);
  // A slate played over several rounds moves its deadline forward each round: look back far enough for the first one.
  const back = slateBack(label);
  let days = weekDays(deadline, span + back - 1, back);
  if (span > 7 && revalidate === 0) days = days.filter((d) => isRecentDay(d, now));
  const fresh = (d: string) => (span > 7 && !isRecentDay(d, now) ? 3600 : revalidate);
  const lists = await Promise.all(leagues.flatMap((l) => days.map((d) => fetchScoreboard(l, d, fresh(d)).catch(() => [] as ScoreEvent[]))));
  return lists.flat();
}

export async function liveScores(games: Game[], deadline: string, revalidate = 30, label?: string | null): Promise<LiveGame[]> {
  const events = await eventsFor(games, deadline, revalidate, label);
  return games.flatMap((g) => { const l = liveFor(g, matchGame(g, events)); return l ? [l] : []; });
}

/** Slates whose games are being played now: from a day before the deadline until a day after the slate's last day. */
export const inWindow = (deadline: string | null, now: number, label?: string | null) =>
  !!deadline && now >= Date.parse(deadline) - 864e5 && now <= Date.parse(deadline) + (slateDays(label) + 1) * 864e5;

/**
 * Records the cover winner for every finished game that has no result yet.
 * Never overwrites a result someone already entered. Then refreshes the sheet if anything changed.
 */
export async function gradeFinals(sb: SupabaseClient, now = Date.now()) {
  const { data: weeks, error } = await sb.from("weeks").select("id,week,label,deadline");
  if (error) throw new Error(error.message);
  const report: { week: string; graded: string[]; unmatched: string[] }[] = [];
  const finals: FinalGame[] = []; // games graded on this run, for "final score" notifications
  for (const w of (weeks ?? []).filter((x) => inWindow(x.deadline, now, x.label))) {
    const { data: rows } = await sb.from("games").select("id,num,league,away,home,fav,spread,line,result,away_score,home_score,kickoff").eq("week_id", w.id);
    const games = (rows ?? []).map((r) => ({ ...r, spread: Number(r.spread), picks: {} })) as (Game & { id: number })[];
    const open = games.filter((g) => !g.result);
    // Graded by hand, or before scores were saved: the result stands, only the score and kickoff are filled in.
    const bare = games.filter((g) => { const r = g as { away_score?: number | null; kickoff?: string | null }; return g.result && (r.away_score == null || !r.kickoff); });
    if (!open.length && !bare.length) continue;
    const events = await eventsFor([...open, ...bare], w.deadline!, 0, w.label, now);
    const graded: string[] = [], unmatched: string[] = [];
    for (const g of bare) {
      const live = liveFor(g, matchGame(g, events));
      if (!live?.completed || live.awayScore === null || live.homeScore === null) continue;
      await sb.from("games").update({ away_score: live.awayScore, home_score: live.homeScore, kickoff: live.start || null }).eq("id", g.id);
    }
    for (const g of open) {
      const m = matchGame(g, events);
      if (!m) { unmatched.push(`${g.away} at ${g.home}`); continue; }
      const live = liveFor(g, m);
      if (!live?.completed || !live.covering) continue;
      const { error: uErr } = await sb.from("games").update({ result: live.covering, away_score: live.awayScore, home_score: live.homeScore, kickoff: live.start || null }).eq("id", g.id).is("result", null);
      if (uErr) continue;
      graded.push(`${g.away} at ${g.home} → ${live.covering} (${live.awayScore}-${live.homeScore})`);
      const { data: picks } = await sb.from("picks").select("player_id,team").eq("game_id", g.id);
      finals.push({ week: w.week, label: w.label ?? `Week ${w.week}`, away: g.away, home: g.home, awayScore: live.awayScore ?? 0, homeScore: live.homeScore ?? 0,
        covering: live.covering, picks: Object.fromEntries((picks ?? []).map((p) => [p.player_id as string, p.team as string])) });
    }
    report.push({ week: w.label ?? `Week ${w.week}`, graded, unmatched });
  }
  const elim = await gradeElim(sb, (weeks ?? []).filter((x) => inWindow(x.deadline, now, x.label) && Date.parse(x.deadline!) <= now));
  const changed = report.some((r) => r.graded.length) || elim.length > 0;
  const pushed = changed && process.env.GOOGLE_SERVICE_ACCOUNT_KEY && process.env.SHEET_ID
    ? await pushDue(sb, process.env.SHEET_ID).then((p) => p.map((x) => `${x.week}: ${x.cells} cells`)).catch((e: Error) => e.message)
    : null;
  return { report, elim, pushed, finals };
}

/** Records the eliminator outcome (survived / life lost) for locked weeks once the group's team has played. */
async function gradeElim(sb: SupabaseClient, weeks: { id: number; week: number; label: string | null; deadline: string | null }[]) {
  if (!weeks.length) return [];
  const ids = weeks.map((w) => w.id);
  const [{ data: players }, { data: votes }, { data: settled }] = await Promise.all([
    sb.from("players").select("id").eq("kind", "human"),
    sb.from("elim_picks").select("week_id,player_id,team").in("week_id", ids),
    sb.from("elim_weeks").select("week_id,override_team,outcome").in("week_id", ids),
  ]);
  const humanIds = (players ?? []).map((p) => p.id as string);
  const done: string[] = [];
  for (const w of weeks) {
    const ew = (settled ?? []).find((x) => x.week_id === w.id);
    if (ew?.outcome) continue; // never overwrite a result someone already entered
    const picks = Object.fromEntries((votes ?? []).filter((v) => v.week_id === w.id).map((v) => [v.player_id, v.team]));
    const team = elimTeam({ picks, override: ew?.override_team ?? null }, humanIds);
    if (!team) continue;
    const outcome = elimOutcome(team, await eventsFor([{ league: "NFL" }], w.deadline!, 0, w.label));
    if (!outcome) continue;
    const { error } = await sb.from("elim_weeks").upsert({ week_id: w.id, outcome });
    if (!error) done.push(`${w.label ?? `Week ${w.week}`}: ${team} → ${outcome}`);
  }
  return done;
}
