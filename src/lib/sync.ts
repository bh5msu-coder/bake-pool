import "server-only";
// Server-side job that reads John's lines from the Google Sheet and writes them to Supabase with the secret key.
import type { SupabaseClient } from "@supabase/supabase-js";
import { nextDeadline } from "./deadline";
import { GAMES_PER_WEEK, dropCarriedOver, nextPeriod, parseConverter, parseSummaryTab, type ParsedGame, type Period, type TabReader } from "./sheet";

const key = (g: { away: string; home: string }) => `${g.away}|${g.home}`;

async function currentSeason(sb: SupabaseClient) {
  const { data } = await sb.from("settings").select("value").eq("key", "season").maybeSingle();
  return Number(data?.value ?? new Date().getFullYear());
}

/** Season periods from the Summary tab; falls back to plain 30-game weeks if the tab can't be read. */
async function periods(read: TabReader): Promise<Period[]> {
  try { return parseSummaryTab(await read("Summary")).periods; } catch { return []; }
}
const periodAt = (ps: Period[], order: number): Period =>
  ps[order - 1] ?? { order, label: `Week ${order}`, games: GAMES_PER_WEEK, winnings: 0 };

export type LinesPlan =
  | { action: "none"; week: number; label: string; message: string; games: ParsedGame[] }
  | { action: "update"; week: number; label: string; weekId: number; message: string; games: ParsedGame[]; changes: { num: number; from: string; to: string }[] }
  | { action: "create"; week: number; label: string; deadline: string; message: string; games: ParsedGame[]; weekId?: number }
  | { action: "conflict"; week: number; label: string; weekId: number; message: string; games: ParsedGame[] };

/**
 * Compares the Converter tab with the slate it was last synced into and decides what to do. Writes nothing.
 * Slates don't arrive in Summary order (the Bowl slate is due before Week 15), so "the current slate" is the week whose
 * lines were synced last, and a new slate goes to the first empty period of its kind.
 */
export async function planLinesSync(sb: SupabaseClient, read: TabReader, now = new Date()): Promise<LinesPlan> {
  const season = await currentSeason(sb);
  const [converter, ps, { data: rows }] = await Promise.all([
    read("Converter"), periods(read),
    sb.from("weeks").select("id,week,label,deadline,lines_synced_at,games(count)").eq("season", season).order("week"),
  ]);
  // Upcoming weeks sit in the table with no games until their lines are posted.
  type WeekRow = { id: number; week: number; label: string | null; deadline: string | null; lines_synced_at: string | null; games: { count: number }[] };
  const all = (rows ?? []) as WeekRow[];
  const syncedAt = (w: WeekRow) => (w.lines_synced_at ? Date.parse(w.lines_synced_at) : 0);
  const withGames = all.filter((w) => (w.games?.[0]?.count ?? 0) > 0).sort((a, b) => syncedAt(a) - syncedAt(b) || a.week - b.week);
  const latest = withGames.at(-1);
  // The sheet isn't cleared between slates, so games from the last few slates can still be on it.
  const recent = withGames.slice(-4);
  const { data: recentGames } = recent.length
    ? await sb.from("games").select("id,week_id,num,away,home,fav,spread,line,result").in("week_id", recent.map((w) => w.id))
    : { data: [] };
  const existing = (recentGames ?? []).filter((g) => g.week_id === latest?.id);
  const older = (recentGames ?? []).filter((g) => g.week_id !== latest?.id);

  if (latest) {
    const label = latest.label ?? `Week ${latest.week}`;
    const games = parseConverter(converter, existing.length || periodAt(ps, latest.week).games);
    const have = new Map(existing.map((g) => [key(g), g]));
    const same = existing.length === games.length && games.every((g) => have.has(key(g)));
    if (same) {
      const changes = games.flatMap((g) => {
        const old = have.get(key(g))!;
        return !old.result && (old.line !== g.line || Number(old.spread) !== g.spread || old.fav !== g.fav)
          ? [{ num: old.num as number, from: old.line as string, to: g.line }] : [];
      });
      return changes.length
        ? { action: "update", week: latest.week, label, weekId: latest.id, games, changes, message: `${changes.length} line${changes.length > 1 ? "s" : ""} moved for ${label}.` }
        : { action: "none", week: latest.week, label, games, message: `${label} already matches the sheet.` };
    }
    // The sheet can lag behind the app (a slate loaded by hand): an older slate on it is not a new one.
    if (dropCarriedOver(games, older).length < 2)
      return { action: "none", week: latest.week, label, games: [], message: `The sheet still shows an older slate than ${label}.` };
    const open = !latest.deadline || now.getTime() < Date.parse(latest.deadline);
    if (open)
      return { action: "conflict", week: latest.week, label, weekId: latest.id, games, message: `The sheet has a different slate than ${label}, which is still open. Replacing it would erase its picks.` };
  }
  const college = parseConverter(converter, 1)[0]?.league === "NCAA";
  const filled = new Set(withGames.map((w) => w.week));
  const p = nextPeriod(ps, filled, college) ?? periodAt(ps, Math.max(0, ...filled) + 1);
  // A short week leaves earlier games in the later columns; they are not part of the new slate.
  const onSheet = parseConverter(converter, p.games);
  const games = dropCarriedOver(onSheet, recentGames ?? []);
  if (!onSheet.length) throw new Error("Couldn't find any games on the Converter tab.");
  if (games.length < 2)
    return { action: "none", week: latest?.week ?? 0, label: latest?.label ?? "", games: [], message: "No new slate on the sheet yet." };
  // Fill the upcoming week if it's already listed. Keep a deadline Brad set by hand when it's within the coming week;
  // otherwise picks lock the Thursday after the lines are posted.
  const slot = all.find((w) => w.week === p.order);
  const next = nextDeadline(now);
  const keep = slot?.deadline && Date.parse(slot.deadline) > now.getTime() && Date.parse(slot.deadline) - now.getTime() < 7 * 864e5;
  return {
    action: "create", week: p.order, label: p.label, deadline: keep ? slot!.deadline! : next.toISOString(), games, weekId: slot?.id,
    message: `New slate found: ${p.label}, ${games.length} games${games.length < p.games ? ` (the Summary tab expects ${p.games})` : ""}.`,
  };
}

export async function applyLinesSync(sb: SupabaseClient, plan: LinesPlan, opts: { replace?: boolean } = {}) {
  const now = new Date().toISOString();
  if (plan.games.some((g) => g.problem)) throw new Error("Fix the flagged games on the sheet first.");
  const rows = (weekId: number) => plan.games.map(({ problem: _p, entryOverride: _o, ...g }) => ({ ...g, week_id: weekId }));

  if (plan.action === "update") {
    for (const g of plan.games) {
      const { error } = await sb.from("games").update({ fav: g.fav, spread: g.spread, line: g.line })
        .eq("week_id", plan.weekId).eq("away", g.away).eq("home", g.home).is("result", null);
      if (error) throw new Error(error.message);
    }
    await sb.from("weeks").update({ lines_synced_at: now }).eq("id", plan.weekId);
  } else if (plan.action === "create") {
    let id = plan.weekId;
    if (id) {
      const { error } = await sb.from("weeks").update({ label: plan.label, deadline: plan.deadline, lines_synced_at: now }).eq("id", id);
      if (error) throw new Error(error.message);
    } else {
      const season = await currentSeason(sb);
      const { data: w, error } = await sb.from("weeks")
        .insert({ season, week: plan.week, label: plan.label, deadline: plan.deadline, lines_synced_at: now }).select("id").single();
      if (error) throw new Error(error.message);
      id = w.id as number;
    }
    const ins = await sb.from("games").insert(rows(id!));
    if (ins.error) throw new Error(ins.error.message);
  } else if (plan.action === "conflict" && opts.replace) {
    const del = await sb.from("games").delete().eq("week_id", plan.weekId);
    if (del.error) throw new Error(del.error.message);
    const ins = await sb.from("games").insert(rows(plan.weekId));
    if (ins.error) throw new Error(ins.error.message);
    await sb.from("weeks").update({ lines_synced_at: now }).eq("id", plan.weekId);
  }
}
