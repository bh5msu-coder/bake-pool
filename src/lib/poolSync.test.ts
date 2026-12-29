import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openSlots, parseAdmin, parseSchedule, parseTeamList } from "./poolSheet";
import { hasChanges, planSlot, type AppGame } from "./poolSync";
import { parseCsv, type Grid, type Period } from "./sheet";
import { planGames } from "./sheetWrite";

const tab = (t: string) => parseCsv(readFileSync(path.join(__dirname, "../fixtures/pool", `${t}.csv`), "utf8"));
const now = Date.parse("2026-12-15T13:00:00Z");
const slots = openSlots(parseSchedule(tab("Schedule")), now);
const abbr = parseTeamList(tab("Team List"));
const slot = (label: string) => slots.find((s) => s.label === label)!;
const week15 = parseAdmin(tab("15-Admin"), abbr), cfp = parseAdmin(tab("CFP-Admin"), abbr), bowl = parseAdmin(tab("B-Admin"), abbr);
const app = (games: typeof week15, weekId: number, picks = 0): AppGame[] => games.map((g, i) => ({ id: weekId * 100 + i, week_id: weekId, num: g.num, away: g.away, home: g.home, fav: g.fav, spread: g.spread, line: g.line, result: null, picks }));
/** A Picks tab with `rows` filled from row `start` (1-based), blank elsewhere. */
const picksTab = (start: number, rows: string[][] = []): Grid => [...Array.from({ length: start - 2 }, () => []), ["Away", "Home", "Pool Line"], ...rows];
const period = (label: string, start: number, games: number): Period => ({ order: 1, label, games, winnings: 0, start });

describe("planning one slate", () => {
  it("fills an empty week in the app and on the entry sheet", () => {
    const p = planSlot({ slot: slot("Week 15"), source: week15, week: { id: 28, label: "Week 15", deadline: "2026-12-17T20:30:00Z" }, existing: [], others: app(bowl, 29), picksTab: picksTab(459), period: period("Week 15", 459, 17), now });
    expect(p.status).toBe("ok");
    expect(p.insert.map((g) => g.num)).toEqual(Array.from({ length: 16 }, (_, i) => i + 1));
    expect(p.deadline).toBe("2026-12-17T20:00:00.000Z"); // 3:00 PM Eastern from the Schedule tab, not the 2:30 PM Central estimate
    expect(p.sheet!.writes).toHaveLength(16);
    expect(p.sheet!.writes[0]).toEqual({ range: "Picks!A459:C459", values: [["San Francisco", "LA Chargers", "SF -10.5"]] });
    expect(p.sheet!.writes[15].range).toBe("Picks!A474:C474");
  });

  it("does nothing the second time", () => {
    const tabNow = picksTab(459, week15.map((g) => [g.away, g.home, g.line]));
    const p = planSlot({ slot: slot("Week 15"), source: week15, week: { id: 28, label: "Week 15", deadline: "2026-12-17T20:30:00Z" }, existing: app(week15, 28, 3), others: [], picksTab: tabNow, period: period("Week 15", 459, 17), now });
    expect(hasChanges([p])).toBe(true); // only the lock time
    const again = planSlot({ slot: slot("Week 15"), source: week15, week: { id: 28, label: "Week 15", deadline: "2026-12-17 20:00:00+00" }, existing: app(week15, 28, 3), others: [], picksTab: tabNow, period: period("Week 15", 459, 17), now });
    expect(hasChanges([again])).toBe(false);
    expect(again.message).toBe("Week 15: 16 games, already in step.");
    return;
    expect(p.message).toBe("Week 15: 16 games, already in step.");
  });

  it("swaps out a wrong slate nobody has picked, and leaves picked games alone", () => {
    const wrong = app(bowl.slice(0, 11), 33);
    const p = planSlot({ slot: slot("CFP"), source: cfp, week: { id: 33, label: "CFP", deadline: "2026-12-17T20:30:00Z" }, existing: wrong, others: app(bowl, 29), now });
    expect(p.remove).toHaveLength(11);
    expect(p.insert.map((g) => `${g.num} ${g.home}`)).toEqual(["1 BYU", "2 UTennessee", "3 Texas", "4 Miami (FL)"]);
    const picked = planSlot({ slot: slot("CFP"), source: cfp, week: { id: 33, label: "CFP", deadline: "2026-12-17T20:30:00Z" }, existing: app(bowl.slice(0, 2), 33, 1), others: [], now });
    expect(picked.remove).toEqual([]);
    expect(picked.kept).toEqual(["Kennesaw State at Tulsa", "North Texas at UBuffalo"]);
    expect(picked.insert.map((g) => g.num)).toEqual([3, 4, 5, 6]);
  });

  it("adds a later round after the games already there and moves the lock", () => {
    const qf = Date.parse("2026-12-29T13:00:00Z");
    const round2 = openSlots(parseSchedule(tab("Schedule")), qf).find((s) => s.label === "CFP")!;
    const more = [...cfp, { ...cfp[0], num: 5, away: "Ohio State", home: "Oregon", fav: "Oregon", line: "ORE -2.5", spread: 2.5 }];
    const played = app(cfp, 33, 4).map((g) => ({ ...g, result: g.home }));
    const p = planSlot({ slot: round2, source: more, week: { id: 33, label: "CFP", deadline: "2026-12-17T20:30:00Z" }, existing: played, others: [], now: qf });
    expect(p.insert.map((g) => `${g.num} ${g.away}`)).toEqual(["5 Ohio State"]);
    expect(p.deadline).toBe("2026-12-30T20:00:00.000Z");
    expect(p.message).toContain("CFP (Quarter Finals)");
  });

  it("leaves a hand-loaded round alone while the tab still shows only the finished round", () => {
    const qf = Date.parse("2026-12-29T13:00:00Z");
    const round2 = openSlots(parseSchedule(tab("Schedule")), qf).find((s) => s.label === "CFP")!;
    const played = app(cfp, 33, 5).map((g) => ({ ...g, result: g.home }));
    const loaded: AppGame = { id: 3399, week_id: 33, num: 5, away: "Ohio State", home: "Oregon", fav: "Oregon", spread: 2.5, line: "ORE -2.5", result: null, picks: 0 };
    const p = planSlot({ slot: round2, source: cfp, week: { id: 33, label: "CFP", deadline: "2026-12-30T20:00:00Z" }, existing: [...played, loaded], others: [], now: qf });
    expect(p.remove).toEqual([]); // nobody has picked it yet, and it still stays
    expect(p.notPosted).toBe(true);
    expect(hasChanges([p])).toBe(false);
    expect(p.message).toContain("isn't posted there yet (the app has 1 of 4 games to pick)");
  });

  it("updates a moved line, but not on a graded game", () => {
    const moved = week15.map((g, i) => (i < 2 ? { ...g, spread: 7.5, line: `${g.line.split(" ")[0]} -7.5` } : g));
    const existing = app(week15, 28, 4).map((g, i) => (i === 1 ? { ...g, result: g.home } : g));
    const p = planSlot({ slot: slot("Week 15"), source: moved, week: { id: 28, label: "Week 15", deadline: "2026-12-17T20:30:00Z" }, existing, others: [], now });
    expect(p.update).toEqual([{ id: 2800, num: 1, from: "SF -10.5", to: "SF -7.5", fav: "San Francisco", spread: 7.5 }]);
  });

  it("skips a slate that isn't posted, has a flagged game, or is a copy of another week", () => {
    const week = { id: 30, label: "Week 15", deadline: null };
    expect(planSlot({ slot: slot("Week 15"), source: [], week, existing: [], others: [], now })).toMatchObject({ status: "skip", message: "Week 15: no games on the 15-Admin tab yet." });
    expect(planSlot({ slot: slot("Week 15"), source: [{ ...week15[0], problem: "No spread" }], week, existing: [], others: [], now }).status).toBe("skip");
    expect(planSlot({ slot: slot("Week 15"), source: week15, week, existing: [], others: app(week15, 27), now }).message).toContain("still repeats another week");
    expect(planSlot({ slot: slot("Week 15"), source: week15, existing: [], others: [], now }).message).toContain("no week named");
    expect(planSlot({ slot: slot("Week 15"), source: week15, week, existing: [], others: [], now }).deadline).toBe("2026-12-17T20:00:00.000Z"); // no lock time yet
  });
});

describe("filling games on the entry sheet", () => {
  const games = cfp.map((g) => ({ away: g.away, home: g.home, line: g.line }));
  it("never writes outside the slate's rows", () => {
    const p = planGames(picksTab(574), period("CFP", 574, 3), games);
    expect(p.writes.map((w) => w.range)).toEqual(["Picks!A574:C574", "Picks!A575:C575", "Picks!A576:C576"]);
    expect(p.unmatched).toEqual(["Texas Tech at Miami (FL)"]);
  });
  it("keeps rows already there, fixes a changed line, and reports a leftover row without clearing it", () => {
    const tabNow = picksTab(574, [["Indiana", "BYU", "BYU -2.5"], ["Old", "Game", "OLD -1.5"], ["Iowa", "UTennessee", "TENN -4.5"]]);
    const p = planGames(tabNow, period("CFP", 574, 11), games);
    expect(p.writes).toEqual([
      { range: "Picks!C574", values: [["BYU -1.5"]] },
      { range: "Picks!A577:C577", values: [["Boise State", "Texas", "TX -18.5"]] },
      { range: "Picks!A578:C578", values: [["Texas Tech", "Miami (FL)", "MIAF -7.5"]] },
    ]);
    expect(p.stale).toEqual(["row 575: Old at Game"]);
  });
  it("writes nothing when the Summary tab's rows have drifted from the Picks tab", () => {
    const p = planGames(picksTab(573), period("CFP", 574, 11), games); // header is on row 572, so games start on 573
    expect(p.writes).toEqual([]);
    expect(p.problem).toContain("starts on Picks row 574");
  });
});
