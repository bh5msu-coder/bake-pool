import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import type { SupabaseClient } from "@supabase/supabase-js";
import { parseLine, resolveFav, type Grid } from "./sheet";
import { planLinesSync } from "./sync";

type G = [away: string, home: string, line: string];
const NFL: G[] = [["Minnesota", "New England", "MIN -5.5"], ["Atlanta", "Cleveland", "CLE -4.5"], ["Tampa Bay", "Baltimore", "BAL -2.5"]];
const WK14: G[] = [...NFL, ["Navy", "Army", "NAVY -1.5"]];
const WK15: G[] = [["Dallas", "Denver", "DEN -3.5"], ["Chicago", "Detroit", "DET -2.5"], ["Seattle", "Arizona", "SEA -6.5"]];
const BOWLS: G[] = [["Kennesaw State", "Tulsa", "TLSA -7.5"], ["North Texas", "UBuffalo", "UNT -11.5"], ["South Alabama", "Fresno State", "FRES -4.5"],
  ["Uconn", "Florida Atlantic", "CONN -2.5"], ["Iowa State", "LSU", "LSU -6.5"]];
const OLD: G[] = [["Notre Dame", "Georgia", "GA -2.5"]]; // last season's leftover, never in this season's games

const converter = (cols: G[]): Grid => [cols.map((c) => c[0]), cols.map((c) => c[1]), cols.map(() => ""), cols.map(() => ""), cols.map((c) => c[2])];
const summary: Grid = [["14", "$60", "$0", "1", "4"], ["15", "$60", "$0", "8", "10"], ["Bowl", "$60", "$0", "14", "18"], ["16", "$60", "$0", "22", "24"]];
const reader = (cols: G[]) => async (tab: string) => (tab === "Summary" ? summary : converter(cols));

interface W { id: number; week: number; label: string; deadline: string | null; lines_synced_at: string | null; games: G[] }
function db(weeks: W[]) {
  const rows = (ids: number[]) => weeks.filter((w) => ids.includes(w.id)).flatMap((w) => w.games.map(([away, home, line], i) =>
    ({ id: w.id * 100 + i, week_id: w.id, num: i + 1, away, home, line, fav: resolveFav(parseLine(line)!.abbr, away, home) ?? home, spread: Math.abs(parseFloat(line.split(" ").pop()!)), result: null })));
  return {
    from: (t: string) => ({
      select: () => ({
        eq: () => t === "settings"
          ? { maybeSingle: async () => ({ data: { value: 2026 } }) }
          : { order: async () => ({ data: weeks.map(({ games, ...w }) => ({ ...w, games: [{ count: games.length }] })) }) },
        in: async (_c: string, ids: number[]) => ({ data: rows(ids) }),
      }),
    }),
  } as unknown as SupabaseClient;
}

const now = new Date("2026-12-12T20:00:00Z");
const wk14: W = { id: 27, week: 1, label: "Week 14", deadline: "2026-12-10T20:30:00Z", lines_synced_at: "2026-12-09T13:30:00Z", games: WK14 };
const wk15: W = { id: 28, week: 2, label: "Week 15", deadline: "2026-12-17T20:30:00Z", lines_synced_at: null, games: [] };
const bowl: W = { id: 29, week: 3, label: "Bowl", deadline: null, lines_synced_at: null, games: [] };
const bowlLoaded: W = { ...bowl, deadline: "2026-12-14T20:30:00Z", lines_synced_at: "2026-12-12T21:00:00Z", games: BOWLS };

describe("lines sync when the Bowl slate comes before Week 15", () => {
  it("does nothing while the sheet still matches Week 14", async () => {
    const plan = await planLinesSync(db([wk14, wk15, bowl]), reader([...WK14, ...OLD]), now);
    expect(plan).toMatchObject({ action: "none", label: "Week 14" });
  });
  it("files an all-college slate under Bowl, not Week 15, without last season's leftover", async () => {
    const plan = await planLinesSync(db([wk14, wk15, bowl]), reader([...BOWLS, ...OLD]), now);
    expect(plan).toMatchObject({ action: "create", label: "Bowl", week: 3, weekId: 29 });
    expect(plan.games).toHaveLength(5);
  });
  it("keeps a Monday deadline already set on the Bowl week", async () => {
    const plan = await planLinesSync(db([wk14, wk15, { ...bowl, deadline: "2026-12-14T20:30:00Z" }]), reader(BOWLS), now);
    expect(plan).toMatchObject({ action: "create", label: "Bowl", deadline: "2026-12-14T20:30:00Z" });
  });
  it("leaves a hand-loaded Bowl alone while the sheet still shows Week 14, before and after the lock", async () => {
    for (const at of [now, new Date("2026-12-15T12:00:00Z")]) {
      const plan = await planLinesSync(db([wk14, wk15, bowlLoaded]), reader([...WK14, ...OLD]), at);
      expect(plan.action).toBe("none");
    }
  });
  it("files the next NFL slate under Week 15 after the Bowl, dropping leftover Week 14 columns", async () => {
    const plan = await planLinesSync(db([wk14, wk15, bowlLoaded]), reader([...WK15, WK14[3], ...OLD]), new Date("2026-12-15T16:00:00Z"));
    expect(plan).toMatchObject({ action: "create", label: "Week 15", week: 2, weekId: 28, deadline: "2026-12-17T20:30:00Z" });
    expect(plan.games.map((g) => g.away)).toEqual(["Dallas", "Chicago", "Seattle"]);
  });
  it("still refuses to replace an open week with a truly different slate", async () => {
    const plan = await planLinesSync(db([wk14, wk15, bowlLoaded]), reader(WK15), now);
    expect(plan).toMatchObject({ action: "conflict", label: "Bowl" });
  });
});
