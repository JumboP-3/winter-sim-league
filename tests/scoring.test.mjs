import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  strokesOnHole,
  playingHandicap,
  computeLeagueHandicap,
  effectiveHandicap,
  scoreBestBall,
  weekEntryStatus,
  effectiveDrops,
  seasonTotal,
  rankTeams,
  formatToPar,
  nineFromCourse,
  MISS_TO_PAR,
} from "../src/scoring.mjs";

const SI9 = [1, 3, 5, 7, 9, 2, 4, 6, 8];

describe("strokesOnHole", () => {
  it("gives strokes on the hardest holes first", () => {
    // hcp 4: strokes on SI 1,2,3,4 (ranks 1-4 of hardest)
    const got = SI9.map((si) => strokesOnHole(4, si, SI9));
    const bySi = Object.fromEntries(SI9.map((si, i) => [si, got[i]]));
    assert.equal(bySi[1], 1);
    assert.equal(bySi[2], 1);
    assert.equal(bySi[3], 1);
    assert.equal(bySi[4], 1);
    assert.equal(bySi[5], 0);
    assert.equal(bySi[9], 0);
  });

  it("gives a second stroke when handicap exceeds 9", () => {
    // hcp 12: one on all, extra on hardest 3 (SI 1,2,3)
    const got = Object.fromEntries(SI9.map((si) => [si, strokesOnHole(12, si, SI9)]));
    assert.equal(got[1], 2);
    assert.equal(got[2], 2);
    assert.equal(got[3], 2);
    assert.equal(got[4], 1);
    assert.equal(got[9], 1);
  });

  it("handles plus handicaps on the easiest holes", () => {
    const got = Object.fromEntries(SI9.map((si) => [si, strokesOnHole(-2, si, SI9)]));
    assert.equal(got[8], -1);
    assert.equal(got[9], -1);
    assert.equal(got[1], 0);
  });

  it("returns 0 for scratch", () => {
    for (const si of SI9) assert.equal(strokesOnHole(0, si, SI9), 0);
  });
});

describe("handicaps", () => {
  it("averages the best of recent differentials", () => {
    // last 5: 8, 4, 6, 10, 5 — best 3: 4,5,6 avg 5
    const h = computeLeagueHandicap([12, 8, 4, 6, 10, 5], {
      recentRounds: 5,
      bestCount: 3,
      allowancePercent: 100,
    });
    assert.equal(h, 5);
  });

  it("applies allowance percent", () => {
    const h = computeLeagueHandicap([10, 10, 10], {
      recentRounds: 5,
      bestCount: 3,
      allowancePercent: 90,
    });
    assert.equal(h, 9);
  });

  it("prefers override, then computed, then starting", () => {
    assert.equal(effectiveHandicap({ override: 7, computed: 5, starting: 12 }), 7);
    assert.equal(effectiveHandicap({ override: null, computed: 5, starting: 12 }), 5);
    assert.equal(effectiveHandicap({ override: null, computed: null, starting: 12 }), 12);
    assert.equal(effectiveHandicap({}), 0);
  });

  it("rounds playing handicap to the nearest stroke", () => {
    assert.equal(playingHandicap(5.4), 5);
    assert.equal(playingHandicap(5.5), 6);
  });
});

describe("best ball", () => {
  it("takes the lower gross and lower net on each hole", () => {
    const holes = [
      { par: 4, si: 1, p1: 5, p2: 4 }, // p1 hcp 2 gets stroke on SI 1 and 2
      { par: 3, si: 3, p1: 3, p2: 4 },
      { par: 5, si: 2, p1: 6, p2: 7 },
      { par: 4, si: 5, p1: 4, p2: 5 },
      { par: 4, si: 7, p1: 4, p2: 4 },
      { par: 3, si: 4, p1: 3, p2: 3 },
      { par: 4, si: 6, p1: 5, p2: 4 },
      { par: 4, si: 8, p1: 4, p2: 5 },
      { par: 5, si: 9, p1: 5, p2: 6 },
    ];
    const r = scoreBestBall(holes, 2, 0);
    assert.equal(r.complete, true);
    // gross best ball: 4,3,6,4,4,3,4,4,5 = 37
    assert.equal(r.teamGross, 37);
    // p1 gets strokes on SI 1 and 2 (holes 1 and 3): net 4,3,5,4,4,3,4,4,5 = 36; p2 is scratch so net=gross
    // hole 1: min(5-1, 4-0)=4; hole 3: min(6-1, 7-0)=5; others min of gross (= already in 37, minus the extra stroke on h3 already counted)
    // 37 - 1 (hole 1 already used p2's 4 which equals p1 net) - 1 (hole 3 p1 net 5 vs p2 7) = 36
    assert.equal(r.teamNet, 36);
    assert.equal(r.par, 36);
    assert.equal(r.grossToPar, 1);
    assert.equal(r.netToPar, 0);
  });

  it("allows a one-player card", () => {
    const holes = Array.from({ length: 9 }, (_, i) => ({
      par: 4, si: i + 1, p1: 4, p2: null,
    }));
    const r = scoreBestBall(holes, 0, 0);
    assert.equal(r.complete, true);
    assert.equal(r.teamGross, 36);
  });
});

describe("entry window", () => {
  const week = { opensAt: "2026-12-01T00:00:00.000-05:00" };
  it("is closed before open", () => {
    const s = weekEntryStatus(week, new Date("2026-11-30T12:00:00-05:00"), 14);
    assert.equal(s.open, false);
    assert.equal(s.reason, "not-open");
  });
  it("is open during the two-week window", () => {
    const s = weekEntryStatus(week, new Date("2026-12-10T12:00:00-05:00"), 14);
    assert.equal(s.open, true);
  });
  it("locks after two weeks", () => {
    const s = weekEntryStatus(week, new Date("2026-12-15T00:00:00-05:00"), 14);
    assert.equal(s.open, false);
    assert.equal(s.reason, "window-closed");
  });
  it("honors commissioner override", () => {
    const locked = weekEntryStatus({ ...week, lockOverride: "locked" }, new Date("2026-12-10T12:00:00-05:00"), 14);
    assert.equal(locked.open, false);
    const opened = weekEntryStatus({ ...week, lockOverride: "open" }, new Date("2026-12-20T12:00:00-05:00"), 14);
    assert.equal(opened.open, true);
  });
});

describe("standings drops", () => {
  it("ramps drops so at least one week counts", () => {
    assert.equal(effectiveDrops(1, 3, 1), 0);
    assert.equal(effectiveDrops(2, 3, 1), 1);
    assert.equal(effectiveDrops(3, 3, 1), 2);
    assert.equal(effectiveDrops(4, 3, 1), 3);
    assert.equal(effectiveDrops(12, 3, 1), 3);
  });

  it("drops the three worst, treating misses as worst", () => {
    const results = [
      { weekId: "1", netToPar: 2, grossToPar: 4 },
      { weekId: "2", netToPar: -3, grossToPar: 0 },
      { weekId: "3", missed: true },
      { weekId: "4", netToPar: 8, grossToPar: 10 },
      { weekId: "5", netToPar: 1, grossToPar: 3 },
    ];
    const t = seasonTotal(results, 5, { drops: 3, minWeeksCounted: 1 });
    assert.equal(t.drops, 3);
    // dropped: miss, +8, +2  → counted: -3 and +1 = -2
    assert.deepEqual(new Set(t.droppedWeekIds), new Set(["1", "3", "4"]));
    assert.equal(t.netToPar, -2);
    assert.equal(t.grossToPar, 3);
  });

  it("keeps a leftover miss in the total if drops are used up", () => {
    const results = [
      { weekId: "1", missed: true },
      { weekId: "2", missed: true },
      { weekId: "3", missed: true },
      { weekId: "4", missed: true },
    ];
    const t = seasonTotal(results, 4, { drops: 3, minWeeksCounted: 1 });
    assert.equal(t.missesCounted, 1);
    assert.equal(t.netToPar, MISS_TO_PAR);
  });

  it("ranks lower net first, then gross, then name", () => {
    const ranked = rankTeams([
      { name: "B", netToPar: -2, grossToPar: 4 },
      { name: "A", netToPar: -2, grossToPar: 3 },
      { name: "C", netToPar: 0, grossToPar: 1 },
    ]);
    assert.deepEqual(ranked.map((t) => t.name), ["A", "B", "C"]);
    assert.equal(ranked[0].rank, 1);
  });
});

describe("helpers", () => {
  it("formats to-par", () => {
    assert.equal(formatToPar(0), "E");
    assert.equal(formatToPar(-3), "-3");
    assert.equal(formatToPar(2), "+2");
  });

  it("slices front and back nines", () => {
    const course = { holes: Array.from({ length: 18 }, (_, i) => ({ par: 4, si: i + 1 })) };
    assert.equal(nineFromCourse(course, "front")[0].si, 1);
    assert.equal(nineFromCourse(course, "back")[0].si, 10);
    assert.equal(nineFromCourse(course, "nine").length, 9);
  });
});
