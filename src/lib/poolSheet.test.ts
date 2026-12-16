import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { openSlots, parseAdmin, parseSchedule, parseTeamList } from "./poolSheet";
import { parseCsv } from "./sheet";

// The pool sheet's tabs as they stood on Tue Dec 15, 2026 (Admin tabs cut to their header rows).
const tab = (t: string) => parseCsv(readFileSync(path.join(__dirname, "../fixtures/pool", `${t}.csv`), "utf8"));
const slots = parseSchedule(tab("Schedule"));
const abbr = parseTeamList(tab("Team List"));

describe("Schedule tab", () => {
  it("reads every slate and round with its Eastern lock time", () => {
    expect(slots).toHaveLength(27);
    expect(slots.find((s) => s.label === "Week 15")).toMatchObject({ tab: "15-Admin", round: "", games: 16 });
    // 3:00 PM Eastern on Thu Dec 17 is 20:00 UTC in winter, and 19:00 UTC on Thu Sep 17 (daylight time).
    expect(new Date(slots.find((s) => s.label === "Week 15")!.due).toISOString()).toBe("2026-12-17T20:00:00.000Z");
    expect(new Date(slots.find((s) => s.label === "Week 2")!.due).toISOString()).toBe("2026-09-17T19:00:00.000Z");
    expect(new Date(slots.find((s) => s.label === "Week 12")!.due).toISOString()).toBe("2026-11-25T22:00:00.000Z"); // Thanksgiving: Wed 5 PM
  });

  it("files the playoff rounds under their slate", () => {
    expect(slots.filter((s) => s.label === "CFP").map((s) => s.round)).toEqual(["First Round", "Quarter Finals", "Semi Finals", "National Championship"]);
    expect(slots.filter((s) => s.label === "Playoffs").map((s) => s.tab)).toEqual(["P-Admin", "P-Admin", "P-Admin", "P-Admin"]);
    expect(slots.find((s) => s.label === "Bowl")).toMatchObject({ tab: "B-Admin", games: 35 });
  });

  it("knows which slates are on the clock", () => {
    const at = (iso: string) => openSlots(slots, Date.parse(iso)).map((s) => s.round ? `${s.label} ${s.round}` : s.label);
    expect(at("2026-12-15T13:00:00Z")).toEqual(["Week 15", "Bowl", "CFP First Round"]); // Tuesday 8 AM Eastern
    expect(at("2026-12-16T13:00:00Z")).toEqual(["Week 15", "CFP First Round"]);
    expect(at("2026-12-17T20:00:00Z")).toEqual([]); // locked
    expect(at("2026-12-21T13:00:00Z")).toEqual([]); // Monday: Week 16 opens Tuesday
    expect(at("2026-12-22T05:00:00Z")).toEqual(["Week 16"]); // midnight Eastern Tuesday
    expect(at("2026-12-29T13:00:00Z")).toEqual(["CFP Quarter Finals", "Week 17"]);
    expect(at("2027-01-12T13:00:00Z")).toEqual(["CFP Semi Finals", "Playoffs Wild Card"]);
  });
});

describe("Admin tabs", () => {
  it("reads a week's games with the pool's short names on the line", () => {
    const games = parseAdmin(tab("15-Admin"), abbr);
    expect(games).toHaveLength(16);
    expect(games[0]).toEqual({ num: 1, league: "NFL", away: "San Francisco", home: "LA Chargers", fav: "San Francisco", spread: 10.5, line: "SF -10.5", problem: undefined });
    expect(games[15]).toMatchObject({ num: 16, away: "New England", home: "Kansas City", line: "KC -10.5" });
    expect(games.every((g) => !g.problem && g.league === "NFL")).toBe(true);
  });

  it("stops at the first empty or broken column", () => {
    const cfp = parseAdmin(tab("CFP-Admin"), abbr);
    expect(cfp.map((g) => `${g.away} at ${g.home} ${g.line}`)).toEqual([
      "Indiana at BYU BYU -1.5", "Iowa at UTennessee TENN -4.5", "Boise State at Texas TX -18.5", "Texas Tech at Miami (FL) MIAF -7.5",
    ]);
    expect(cfp.every((g) => g.league === "NCAA")).toBe(true);
    expect(parseAdmin(tab("B-Admin"), abbr)).toHaveLength(34);
  });

  it("returns nothing for a tab that isn't an Admin tab, and flags a game with no favourite", () => {
    expect(parseAdmin(tab("Schedule"))).toEqual([]);
    const grid = [["Away", "", "", "Navy"], ["Home", "", "", "Army"], ["Favorite", "", "", ""], ["Line", "", "", "-1.5"]];
    expect(parseAdmin(grid)[0].problem).toBe("Can't tell which team is favoured");
    expect(parseAdmin([["Away", "", "", "Navy"], ["Home", "", "", "Army"], ["Favorite", "", "", "Navy"], ["Line", "", "", "-1.5"]])[0]).toMatchObject({ line: "Navy -1.5", league: "NCAA" });
  });
});
