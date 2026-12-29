// Keeps each open slate's games in step with John's main pool sheet: in the app (Supabase) and on the entry sheet's
// Picks tab. The planning is pure, so a dry run needs no database.
import type { SupabaseClient } from "@supabase/supabase-js";
import { openSlots, parseAdmin, parseSchedule, parseTeamList, type Slot } from "./poolSheet";
import { parseLine, parseSummaryTab, type Grid, type ParsedGame, type Period, type TabReader } from "./sheet";
import { planGames, type CellWrite, type GamesPlan } from "./sheetWrite";

export interface AppGame { id: number; week_id: number; num: number; away: string; home: string; fav: string; spread: number | string; line: string; result: string | null; picks: number }
export interface AppWeek { id: number; label: string; deadline: string | null }

export interface SlotPlan {
  label: string; tab: string; round: string;
  /** "skip" = nothing can be done this run (see message); "ok" = in step or has changes to apply. */
  status: "ok" | "skip";
  message: string;
  weekId?: number;
  insert: ParsedGame[];
  update: { id: number; num: number; from: string; to: string; fav: string; spread: number }[];
  /** Games in the app that the pool sheet doesn't list and nobody has picked: removed. */
  remove: { id: number; num: number; game: string }[];
  /** Same, but someone has picked them or they're graded: left alone and reported. */
  kept: string[];
  /** A new lock time, when the app's differs from the Schedule tab's Due time for the slate (or round) on the clock. */
  deadline?: string;
  sheet: GamesPlan | null;
  /** The round on the clock isn't on the pool sheet's tab yet (it lists only games that are already final). */
  notPosted?: boolean;
}

const key = (g: { away: string; home: string }) => `${g.away}|${g.home}`;
const name = (g: { away: string; home: string }) => `${g.away} at ${g.home}`;
const changed = (p: SlotPlan) => p.insert.length + p.update.length + p.remove.length + (p.deadline ? 1 : 0) + (p.sheet?.writes.length ?? 0);
export const hasChanges = (plans: SlotPlan[]) => plans.some((p) => changed(p) > 0);

/**
 * What one open slate needs. `source` is the slate's games on the pool sheet, `existing` the app's games for that
 * week, `others` every other week's games (a tab that mostly repeats another week is an old copy, not a new slate).
 */
export function planSlot(a: {
  slot: Slot; source: ParsedGame[]; week?: AppWeek; existing: AppGame[]; others: { away: string; home: string; line: string }[];
  picksTab?: Grid; period?: Period; now: number;
}): SlotPlan {
  const { slot, source, week, existing } = a;
  const base: SlotPlan = { label: slot.label, tab: slot.tab, round: slot.round, status: "skip", message: "", weekId: week?.id, insert: [], update: [], remove: [], kept: [], sheet: null };
  const what = slot.round ? `${slot.label} (${slot.round})` : slot.label;
  if (!source.length) return { ...base, message: `${what}: no games on the ${slot.tab} tab yet.` };
  if (!week) return { ...base, message: `${what}: the app has no week named ${slot.label}.` };
  const bad = source.filter((g) => g.problem);
  if (bad.length) return { ...base, message: `${what}: fix on the pool sheet first: ${bad.map((g) => `${name(g)} (${g.problem})`).join("; ")}.` };
  const dupes = new Set(a.others.map((g) => `${key(g)}|${g.line}`));
  const copied = source.filter((g) => dupes.has(`${key(g)}|${g.line}`)).length;
  if (copied * 2 > source.length) return { ...base, message: `${what}: the ${slot.tab} tab still repeats another week's games.` };

  const have = new Map(existing.map((g) => [key(g), g]));
  const onSheet = new Set(source.map(key));
  const extra = existing.filter((g) => !onSheet.has(key(g)));
  // A tab that lists only games already final is a finished round: it says nothing about the round on the clock, so
  // games loaded by hand for that round are never treated as wrong.
  const notPosted = source.every((g) => have.get(key(g))?.result);
  const gone = notPosted ? [] : extra.filter((g) => !g.picks && !g.result);
  const remove = gone.map((g) => ({ id: g.id, num: g.num, game: name(g) }));
  const kept = extra.filter((g) => !gone.includes(g)).map(name);
  const stay = existing.filter((g) => !gone.includes(g));
  const fresh = source.filter((g) => !have.has(key(g)));
  // A slate rebuilt from nothing takes the pool sheet's order; games added later (a new round) go after the rest.
  const from = stay.length ? Math.max(...stay.map((g) => g.num)) : 0;
  const insert = fresh.map((g, i) => ({ ...g, num: from + i + 1 }));
  const update = source.flatMap((g) => {
    const old = have.get(key(g));
    return old && !old.result && (old.line !== g.line || Number(old.spread) !== g.spread || old.fav !== g.fav)
      ? [{ id: old.id, num: old.num, from: old.line, to: g.line, fav: g.fav, spread: g.spread }] : [];
  });
  // The Schedule tab is the pool's own deadline, so it always wins (the weekly estimate is half an hour later).
  const deadline = !week.deadline || Date.parse(week.deadline) !== slot.due ? new Date(slot.due).toISOString() : undefined;
  const sheet = a.picksTab && a.period ? planGames(a.picksTab, a.period, source) : null;

  const plan: SlotPlan = { ...base, status: "ok", insert, update, remove, kept, deadline, sheet, notPosted };
  const bits = [
    notPosted && `the ${slot.tab} tab still lists only finished games, so this round isn't posted there yet (the app has ${existing.filter((g) => !g.result).length} of ${slot.games} games to pick)`,
    insert.length && `${insert.length} game${insert.length > 1 ? "s" : ""} to add`,
    update.length && `${update.length} line${update.length > 1 ? "s" : ""} moved`,
    remove.length && `${remove.length} wrong game${remove.length > 1 ? "s" : ""} to remove`,
    !notPosted && kept.length && `${kept.length} not on the pool sheet but already picked or graded (left alone)`,
    deadline && "lock time set from the Schedule tab",
    sheet?.problem && `entry sheet not filled: ${sheet.problem}`,
    sheet?.writes.length && `${sheet.writes.length} entry-sheet row${sheet.writes.length > 1 ? "s" : ""} to fill`,
    sheet?.unmatched.length && `${sheet.unmatched.length} game${sheet.unmatched.length > 1 ? "s" : ""} with no free row on the entry sheet`,
    !notPosted && sheet?.stale.length && `${sheet.stale.length} entry-sheet row${sheet.stale.length > 1 ? "s" : ""} holding a game the slate no longer has`,
  ].filter(Boolean);
  return { ...plan, message: `${what}: ${bits.length ? bits.join(", ") : `${source.length} games, already in step`}.` };
}

/**
 * Reads the pool sheet's Schedule, and for every slate on the clock compares its Admin tab with the app and the
 * entry sheet. Writes nothing. `readEntry` is the entry sheet (Summary and Picks tabs); leave it out to plan the
 * app side only. `teamList` fetches the pool sheet's hidden Team List tab (short names for the lines).
 */
export async function planPoolSync(sb: SupabaseClient, readPool: TabReader, readEntry: TabReader | null, now = new Date(), teamList?: () => Promise<Grid>): Promise<SlotPlan[]> {
  const slots = openSlots(parseSchedule(await readPool("Schedule")), now.getTime());
  if (!slots.length) return [];
  const { data: setting } = await sb.from("settings").select("value").eq("key", "season").maybeSingle();
  const season = Number(setting?.value ?? now.getFullYear());
  const [listed, weeksRes, entry] = await Promise.all([
    teamList ? teamList().then(parseTeamList, () => new Map<string, string>()) : new Map<string, string>(),
    sb.from("weeks").select("id,label,week,deadline").eq("season", season),
    readEntry ? Promise.all([readEntry("Summary"), readEntry("Picks")]) : null,
  ]);
  if (weeksRes.error) throw new Error(weeksRes.error.message);
  const weeks = (weeksRes.data ?? []).map((w) => ({ id: w.id as number, label: (w.label as string) ?? `Week ${w.week}`, deadline: w.deadline as string | null }));
  const ids = weeks.map((w) => w.id);
  const gamesRes = ids.length ? await sb.from("games").select("id,week_id,num,away,home,fav,spread,line,result,picks(count)").in("week_id", ids) : { data: [], error: null };
  if (gamesRes.error) throw new Error(gamesRes.error.message);
  const games: AppGame[] = (gamesRes.data ?? []).map((g) => ({ ...(g as unknown as AppGame), picks: (g.picks as { count: number }[])?.[0]?.count ?? 0 }));
  const periods = entry ? parseSummaryTab(entry[0]).periods : [];
  // Short names: the ones already printed on this season's lines, then the pool sheet's own list on top.
  const abbr = new Map<string, string>();
  for (const g of games) { const p = parseLine(g.line); if (p && p.abbr !== g.fav) abbr.set(g.fav, p.abbr); }
  for (const [team, short] of listed) abbr.set(team, short);

  const out: SlotPlan[] = [];
  for (const slot of slots) {
    // A slate with no tab yet is simply not posted.
    const source = await readPool(slot.tab).then((g) => parseAdmin(g, abbr), () => []);
    const week = weeks.find((w) => w.label === slot.label);
    out.push(planSlot({
      slot, source, week, now: now.getTime(),
      existing: games.filter((g) => g.week_id === week?.id), others: games.filter((g) => g.week_id !== week?.id),
      picksTab: entry?.[1], period: periods.find((p) => p.label === slot.label),
    }));
  }
  return out;
}

/** Applies the plans: the app first, then the entry sheet (when `write` is given). Safe to repeat. */
export async function applyPoolSync(sb: SupabaseClient, plans: SlotPlan[], write?: (updates: CellWrite[]) => Promise<number>) {
  let cells = 0;
  for (const p of plans) {
    if (p.status !== "ok" || !p.weekId) continue;
    const fail = (e: { message: string } | null) => { if (e) throw new Error(`${p.label}: ${e.message}`); };
    if (p.remove.length) fail((await sb.from("games").delete().in("id", p.remove.map((g) => g.id))).error);
    for (const u of p.update) fail((await sb.from("games").update({ fav: u.fav, spread: u.spread, line: u.to }).eq("id", u.id).is("result", null)).error);
    if (p.insert.length) fail((await sb.from("games").insert(p.insert.map(({ problem: _p, entryOverride: _o, ...g }) => ({ ...g, week_id: p.weekId })))).error);
    if (p.insert.length || p.update.length || p.remove.length || p.deadline)
      fail((await sb.from("weeks").update({ lines_synced_at: new Date().toISOString(), ...(p.deadline ? { deadline: p.deadline } : {}) }).eq("id", p.weekId)).error);
    if (write && p.sheet?.writes.length) cells += await write(p.sheet.writes);
  }
  return { cells };
}
