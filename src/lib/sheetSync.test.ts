import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("./data", () => ({}));
vi.mock("./google", () => ({}));

import { fixtureSeason } from "./fixture";
import { openWeeks } from "./sheetSync";

describe("which weeks the picks sync covers", () => {
  it("takes every open week with games, not just the first", () => {
    const [a, b, c, d] = fixtureSeason().weeks;
    const now = Date.parse("2026-12-29T16:00:00Z");
    const weeks = [
      { ...a, id: 30, deadline: "2026-12-24T20:00:00Z" },             // locked
      { ...b, id: 31, deadline: "2026-12-31T20:00:00Z" },             // open NFL week
      { ...c, id: 32, deadline: "2027-01-07T20:00:00Z", games: [] },  // open, nothing posted
      { ...d, id: 33, deadline: "2026-12-30T20:00:00Z" },             // open CFP round
    ];
    expect(openWeeks(weeks, now).map((w) => w.id)).toEqual([31, 33]);
  });
});
