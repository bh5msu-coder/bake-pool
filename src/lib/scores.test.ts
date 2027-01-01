import { describe, expect, it } from "vitest";
import events from "@/fixtures/espn-week6.json";
import { fixtureRaw } from "./fixture";
import type { Game } from "./scoring";
import { coverer, fullyStored, liveFor, matchGame, slateBack, slateDays, storedFinals, teamMatches, weekDays, withStored, type ScoreEvent } from "./scores";

const evs = events as ScoreEvent[];
const wk6 = fixtureRaw.weeks.find((w) => w.week === 6)!.games as unknown as Game[];

describe("matching the sheet's names to ESPN", () => {
  it("finds every Week 6 game on ESPN's scoreboard", () => {
    const missing = wk6.filter((g) => !matchGame(g, evs)).map((g) => `${g.away} at ${g.home}`);
    expect(missing).toEqual([]);
  });
  it("handles the sheet's school spellings", () => {
    const t = (names: string[]) => ({ names, score: null });
    expect(teamMatches("UTennessee", "NCAA", t(["Tennessee", "Volunteers", "Tennessee Volunteers", "TENN"]))).toBe(true);
    expect(teamMatches("Miami (FL)", "NCAA", t(["Miami", "Hurricanes", "Miami Hurricanes", "MIA"]))).toBe(true);
    expect(teamMatches("Miami (FL)", "NCAA", t(["Miami (OH)", "RedHawks", "Miami (OH) RedHawks", "M-OH"]))).toBe(false);
    expect(teamMatches("Texas", "NCAA", t(["Texas Tech", "Red Raiders", "Texas Tech Red Raiders", "TTU"]))).toBe(false);
    expect(teamMatches("UNC", "NCAA", t(["North Carolina", "Tar Heels", "North Carolina Tar Heels", "UNC"]))).toBe(true);
    expect(teamMatches("Central Florida", "NCAA", t(["UCF", "Knights", "UCF Knights", "UCF"]))).toBe(true);
    expect(teamMatches("LA Rams", "NFL", t(["Los Angeles", "Rams", "Los Angeles Rams", "LAR"]))).toBe(true);
    expect(teamMatches("LA Rams", "NFL", t(["Los Angeles", "Chargers", "Los Angeles Chargers", "LAC"]))).toBe(false);
  });
});

describe("against the spread", () => {
  const g = { away: "Seattle", home: "Denver", fav: "Seattle", spread: 2.5 };
  it("needs the favourite to win by more than the spread", () => {
    expect(coverer(g, 21, 17)).toBe("Seattle");
    expect(coverer(g, 14, 17)).toBe("Denver");
    expect(coverer(g, 20, 18)).toBe("Denver");
    expect(coverer({ ...g, spread: 3 }, 20, 17)).toBe("PUSH");
  });
  it("grades Thursday's real game the way the sheet did (Denver covered)", () => {
    const sea = wk6[0];
    const live = liveFor(sea, matchGame(sea, evs))!;
    expect(live).toMatchObject({ state: "post", completed: true, awayScore: 14, homeScore: 17, covering: "Denver", start: "2026-10-16T00:15Z" });
  });
  it("covers the Thursday-to-Monday window in Central time", () => {
    expect(weekDays("2026-10-22T19:30:00Z")).toEqual(["20261021", "20261022", "20261023", "20261024", "20261025", "20261026", "20261027"]);
  });
});

describe("elimOutcome", () => {
  const ev = (away: [string, number], home: [string, number], completed = true) => ({
    id: "1", league: "NFL" as const, date: "", state: completed ? "post" as const : "in" as const, detail: "", completed,
    away: { names: [away[0]], score: away[1] }, home: { names: [home[0]], score: home[1] },
  });
  it("survives when the group's team loses or ties, dies when it wins, waits until final", async () => {
    const { elimOutcome } = await import("./scores");
    expect(elimOutcome("NY Jets", [ev(["NYJ", 19], ["NE", 26])])).toBe("survived");
    expect(elimOutcome("NY Jets", [ev(["NYJ", 27], ["NE", 26])])).toBe("died");
    expect(elimOutcome("NY Jets", [ev(["NYJ", 20], ["NE", 20])])).toBe("survived");
    expect(elimOutcome("NY Jets", [ev(["NYJ", 3], ["NE", 26], false)])).toBeNull();
    expect(elimOutcome("NY Jets", [ev(["MIA", 3], ["NE", 26])])).toBeNull();
  });
});

describe("bowl season", () => {
  it("covers every bowl day from a Monday Dec 14 lock through Jan 2", () => {
    const days = weekDays("2026-12-14T20:30:00Z", slateDays("Bowl"));
    expect(days[0]).toBe("20261213");
    expect(days).toContain("20261215");
    expect(days).toContain("20270102");
    expect(slateDays("Week 15")).toBe(7);
    expect(slateDays(null)).toBe(7);
    expect(slateDays("CFP")).toBe(42);
  });
  it("still reaches round one of the CFP after the lock moves to the quarterfinals", () => {
    // The lock moved from Dec 17 to Dec 30; the first-round games were Dec 18 to 20.
    const days = weekDays("2026-12-30T20:00:00Z", slateDays("CFP") + slateBack("CFP") - 1, slateBack("CFP"));
    expect(days).toContain("20261218");
    expect(days).toContain("20261220");
    expect(days).toContain("20270101");
    expect(days).toContain("20270125");
    expect(slateBack("Week 15")).toBe(1);
    expect(slateBack("Bowl")).toBe(1);
    expect(weekDays("2026-10-22T19:30:00Z", 7, slateBack("Week 8"))[0]).toBe("20261021");
  });
  it("matches Appalachian State to ESPN's App State", () => {
    expect(teamMatches("Appalachian State", "NCAA", { names: ["App State", "App State", "App State Mountaineers", "APP", "Mountaineers"], score: null })).toBe(true);
    expect(teamMatches("MTSU", "NCAA", { names: ["Middle Tennessee", "MTSU", "Middle Tennessee Blue Raiders", "MTSU", "Blue Raiders"], score: null })).toBe(true);
  });
});

describe("stored final scores", () => {
  const games = [
    { num: 1, result: "Texas", awayScore: 18, homeScore: 44 },
    { num: 2, result: "Iowa", awayScore: null, homeScore: null },
    { num: 3, result: null, awayScore: null, homeScore: null },
  ];
  it("turns saved scores into finals and skips games without one", () => {
    const s = storedFinals(games);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ num: 1, completed: true, awayScore: 18, homeScore: 44, covering: "Texas" });
  });
  it("fills in a game the feed left out and keeps what the feed has", () => {
    const fed = { num: 3, state: "in" as const, detail: "Q2", completed: false, start: "2026-12-30T20:00Z", awayScore: 7, homeScore: 3, covering: "X" };
    const out = withStored([fed], storedFinals(games));
    expect(out.find((g) => g.num === 1)?.homeScore).toBe(44);
    expect(out.find((g) => g.num === 3)).toEqual(fed);
  });
  it("prefers the saved final when the feed shows the game unfinished", () => {
    const fed = { num: 1, state: "pre" as const, detail: "", completed: false, start: "2026-12-19T20:00Z", awayScore: null, homeScore: null, covering: null };
    expect(withStored([fed], storedFinals(games))[0]).toMatchObject({ completed: true, awayScore: 18, start: "2026-12-19T20:00Z" });
  });
});

describe("fully stored weeks", () => {
  const g = { result: "Texas", awayScore: 18, homeScore: 44, kickoff: "2026-12-19T17:00:00Z" };
  it("needs a result, both scores and a kickoff on every game", () => {
    expect(fullyStored([g, g])).toBe(true);
    expect(fullyStored([g, { ...g, kickoff: null }])).toBe(false);
    expect(fullyStored([g, { ...g, result: null }])).toBe(false);
    expect(fullyStored([])).toBe(false);
  });
  it("uses the saved kickoff as the start time", () => {
    expect(storedFinals([{ num: 1, ...g }])[0].start).toBe(g.kickoff);
  });
});
