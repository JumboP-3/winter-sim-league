import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  strokesOnHole,
  playingHandicap,
  computeLeagueHandicap,
  applyAllowance,
  blendedDifferentials,
  effectiveHandicap,
  handicapSource,
  scoreBestBall,
  weekEntryStatus,
  scoreEditStatus,
  SCORE_EDIT_HOURS,
  effectiveDrops,
  seasonTotal,
  rankTeams,
  formatToPar,
  nineFromCourse,
  pointsForPlace,
  awardWeekPoints,
  playedHoles,
  applyHoleOverrides,
  cardDifferentials,
  teeYardTotal,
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
  it("averages the best of recent differentials without applying allowance", () => {
    // last 5: 8, 4, 6, 10, 5 — best 3: 4,5,6 avg 5
    const h = computeLeagueHandicap([12, 8, 4, 6, 10, 5], {
      recentRounds: 5,
      bestCount: 3,
    });
    assert.equal(h, 5);
  });

  it("applies allowance to starting and computed handicaps", () => {
    assert.equal(applyAllowance(10, 80), 8);
    const settings = { allowancePercent: 80, minLeagueRounds: 5, recentRounds: 5, bestCount: 3 };
    assert.equal(effectiveHandicap({ starting: 10, league: [] }, settings), 8);
    // Five league rounds of 10 replace all phantoms; 80% of 10 is 8
    assert.equal(effectiveHandicap({ starting: 6, league: [10, 10, 10, 10, 10] }, settings), 8);
  });

  it("blends the starting handicap in as phantom rounds, replaced oldest first", () => {
    const settings = { allowancePercent: 80, minLeagueRounds: 5, recentRounds: 5, bestCount: 3 };
    assert.deepEqual(blendedDifferentials(10, [], settings), [10, 10, 10, 10, 10]);
    assert.deepEqual(blendedDifferentials(10, [4], settings), [10, 10, 10, 10, 4]);
    assert.deepEqual(blendedDifferentials(10, [4, 8], settings), [10, 10, 10, 4, 8]);
    assert.deepEqual(blendedDifferentials(10, [1, 2, 3, 4, 5], settings), [1, 2, 3, 4, 5]);
    assert.deepEqual(blendedDifferentials(10, [1, 2, 3, 4, 5, 6], settings), [1, 2, 3, 4, 5, 6]);

    // 0 rounds: best 3 of five 10s = 10, times 80% = 8
    assert.equal(effectiveHandicap({ starting: 10, league: [] }, settings), 8);
    assert.equal(handicapSource({ starting: 10, league: [] }, settings), "starting");

    // 1 league round of 4: window [10,10,10,10,4], best 3 = 4,10,10 avg 8, times 80% = 6.4
    assert.equal(effectiveHandicap({ starting: 10, league: [4] }, settings), 6.4);
    assert.equal(handicapSource({ starting: 10, league: [4] }, settings), "blended");

    // 5 league rounds: fully league-based, best 3 of [12, 4, 8, 6, 5] = 4,5,6 avg 5, times 80% = 4
    assert.equal(effectiveHandicap({ starting: 10, league: [12, 4, 8, 6, 5] }, settings), 4);
    assert.equal(handicapSource({ starting: 10, league: [12, 4, 8, 6, 5] }, settings), "league");
  });

  it("lets the phantom count be changed in settings", () => {
    const settings = { allowancePercent: 100, minLeagueRounds: 3, recentRounds: 5, bestCount: 3 };
    assert.deepEqual(blendedDifferentials(9, [3], settings), [9, 9, 3]);
    // best 3 of [9,9,3] = 9,9,3 avg 7
    assert.equal(effectiveHandicap({ starting: 9, league: [3] }, settings), 7);
  });

  it("prefers a commissioner override, still at 80%", () => {
    const settings = { allowancePercent: 80, minLeagueRounds: 5, recentRounds: 5, bestCount: 3 };
    assert.equal(effectiveHandicap({ override: 7, starting: 12, league: [5, 5, 5, 5, 5] }, settings), 5.6);
    assert.equal(effectiveHandicap({ override: null, starting: 12, league: [] }, { ...settings, allowancePercent: 100 }), 12);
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
  const dropSettings = { drops: 3, dropStartWeek: 8 };

  it("does not drop any weeks until the drop-start week", () => {
    assert.equal(effectiveDrops(1, dropSettings), 0);
    assert.equal(effectiveDrops(7, dropSettings), 0);
    assert.equal(effectiveDrops(8, dropSettings), 3);
    assert.equal(effectiveDrops(12, dropSettings), 3);
  });

  it("drops the three lowest-point weeks, including a miss and The Masters", () => {
    const results = [
      { weekId: "1", points: 300, netToPar: -3 },
      { weekId: "2", points: 75, netToPar: 2 },
      { weekId: "3", missed: true, points: 0 },
      { weekId: "4", points: 45, netToPar: 4 },
      { weekId: "5", points: 190, netToPar: -1 },
      { weekId: "6", points: 110, netToPar: 0 },
      { weekId: "7", points: 80, netToPar: 1 },
      { weekId: "8", points: 200, netToPar: -2 }, // Masters, still droppable
    ];
    const t = seasonTotal(results, 8, dropSettings);
    assert.equal(t.drops, 3);
    // dropped: miss (0), 45, 75 → counted: 300+190+110+80+200 = 880
    assert.deepEqual(new Set(t.droppedWeekIds), new Set(["2", "3", "4"]));
    assert.equal(t.points, 880);
    assert.equal(t.weeksCounted, 5);
  });

  it("counts every week, including misses as 0, before week 8", () => {
    const results = [
      { weekId: "1", points: 300, netToPar: -3 },
      { weekId: "2", missed: true, points: 0 },
      { weekId: "3", points: 45, netToPar: 4 },
    ];
    const t = seasonTotal(results, 3, dropSettings);
    assert.equal(t.drops, 0);
    assert.equal(t.points, 345);
    assert.equal(t.missesCounted, 1);
  });

  it("ranks higher points first, then better net, then name", () => {
    const ranked = rankTeams([
      { name: "B", points: 500, netToPar: -2, grossToPar: 4 },
      { name: "A", points: 500, netToPar: -2, grossToPar: 3 },
      { name: "C", points: 300, netToPar: 0, grossToPar: 1 },
    ]);
    assert.deepEqual(ranked.map((t) => t.name), ["A", "B", "C"]);
    assert.equal(ranked[0].rank, 1);
  });
});

describe("FedEx points", () => {
  it("pays 500 for a regular-week win and 1000 at The Masters", () => {
    assert.equal(pointsForPlace(1), 500);
    assert.equal(pointsForPlace(2), 300);
    assert.equal(pointsForPlace(5), 110);
    assert.equal(pointsForPlace(1, { double: true }), 1000);
    assert.equal(pointsForPlace(2, { double: true }), 600);
  });

  it("splits tied places by averaging their points", () => {
    const awarded = awardWeekPoints([
      { teamId: "a", name: "A", netToPar: -4, grossToPar: -1 },
      { teamId: "b", name: "B", netToPar: -4, grossToPar: -1 },
      { teamId: "c", name: "C", netToPar: 0, grossToPar: 2 },
      { teamId: "d", name: "D", missed: true },
    ]);
    const byId = Object.fromEntries(awarded.map((r) => [r.teamId, r]));
    assert.equal(byId.a.points, 400); // (500+300)/2
    assert.equal(byId.b.points, 400);
    assert.equal(byId.a.place, 1);
    assert.equal(byId.a.tied, true);
    assert.equal(byId.c.points, 190);
    assert.equal(byId.c.place, 3);
    assert.equal(byId.d.points, 0);
    assert.equal(byId.d.place, null);
  });

  it("doubles the whole table for a Masters week", () => {
    const awarded = awardWeekPoints([
      { teamId: "a", netToPar: -3, grossToPar: 0 },
      { teamId: "b", netToPar: 1, grossToPar: 3 },
    ], { double: true });
    const byId = Object.fromEntries(awarded.map((r) => [r.teamId, r]));
    assert.equal(byId.a.points, 1000);
    assert.equal(byId.b.points, 600);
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


describe("18-hole weeks and scorecards", () => {
  it("doubles the rounded 9-hole playing handicap for 18 holes", () => {
    assert.equal(playingHandicap(8), 8);
    assert.equal(playingHandicap(8, 9), 8);
    assert.equal(playingHandicap(8, 18), 16);
    assert.equal(playingHandicap(10.4, 18), 20);
  });

  it("returns all 18 holes when the side is 18", () => {
    const course = { holes: Array.from({ length: 18 }, (_, i) => ({ par: 4, si: i + 1 })) };
    assert.equal(nineFromCourse(course, "18").length, 18);
    assert.equal(nineFromCourse(course, "front").length, 9);
  });

  it("allocates a doubled handicap across an 18-hole card", () => {
    const holes = Array.from({ length: 18 }, (_, i) => ({ par: 4, si: i + 1, p1: 4, p2: 5 }));
    const scored = scoreBestBall(holes, 8, 0);
    assert.equal(scored.p1Playing, 16);
    assert.equal(scored.p2Playing, 0);
    const strokes = scored.holes.map((h) => h.p1Strokes);
    assert.equal(strokes.filter((n) => n === 1).length, 16);
    assert.equal(strokes[16], 0); // SI 17
    assert.equal(strokes[17], 0);
  });

  it("splits an 18-hole card into two 9-hole differentials", () => {
    const holes = [
      ...Array.from({ length: 9 }, () => ({ par: 4 })),
      ...Array.from({ length: 9 }, () => ({ par: 4 })),
    ];
    const scores = [4,4,4,4,4,4,4,4,5,  5,5,5,4,4,4,4,4,4];
    // front +1, back +3
    assert.deepEqual(cardDifferentials(holes, scores), [1, 3]);
    assert.deepEqual(cardDifferentials(holes.slice(0, 9), scores.slice(0, 9)), [1]);
    assert.deepEqual(cardDifferentials(holes, scores.slice(0, 17)), []);
  });

  it("applies commissioner par and SI overrides", () => {
    const holes = Array.from({ length: 9 }, (_, i) => ({ par: 4, si: i + 1 }));
    const next = applyHoleOverrides(holes, { 5: { par: 5, si: 1 } });
    assert.equal(next[4].par, 5);
    assert.equal(next[4].si, 1);
    assert.equal(next[0].par, 4);
  });

  it("attaches selected tee yardages and uses 18-hole SI on a front nine", () => {
    // St Andrews front: SI 10,6,16,8,2,12,4,14,18 — hardest is hole 5 (SI 2)
    const sis = [10, 6, 16, 8, 2, 12, 4, 14, 18, 15, 7, 3, 11, 1, 9, 13, 5, 17];
    const yards = Array.from({ length: 18 }, (_, i) => 300 + i);
    const course = {
      holes: sis.map((si, i) => ({ par: 4, si })),
      tees: [{ name: "Blue", yards, total: yards.reduce((a, b) => a + b, 0) }],
      defaultTee: "Blue",
    };
    const played = playedHoles(course, { side: "front", teeName: "Blue" });
    assert.equal(played.length, 9);
    assert.equal(played[0].yards, 300);
    assert.equal(played[4].si, 2);
    const scored = scoreBestBall(played.map((h) => ({ ...h, p1: 4 })), 2, 0);
    // 2 strokes on the two hardest of this nine: SI 2 (hole 5) and SI 4 (hole 7)
    assert.equal(scored.holes[4].p1Strokes, 1);
    assert.equal(scored.holes[6].p1Strokes, 1);
    assert.equal(scored.holes[0].p1Strokes, 0);
    assert.equal(teeYardTotal(course.tees[0], "front"), yards.slice(0, 9).reduce((a, b) => a + b, 0));
  });
});

describe("score edit window", () => {
  const weekOpen = { open: true, locked: false };
  const weekClosed = { open: false, locked: true };

  it("lets a player post when there is no submission and the week is open", () => {
    const s = scoreEditStatus({ submittedAt: null }, weekOpen, new Date("2027-01-10T12:00:00Z"));
    assert.equal(s.canEdit, true);
    assert.equal(s.reason, "new");
  });

  it("allows edits within 24 hours of the first submission", () => {
    const submittedAt = "2027-01-10T12:00:00Z";
    const s = scoreEditStatus({ submittedAt }, weekOpen, new Date("2027-01-11T11:59:00Z"));
    assert.equal(s.canEdit, true);
    assert.equal(s.reason, "in-edit-window");
    assert.equal(new Date(s.editableUntil).toISOString(), "2027-01-11T12:00:00.000Z");
    assert.equal(SCORE_EDIT_HOURS, 24);
  });

  it("locks after 24 hours and does not use a later update time", () => {
    const score = { submittedAt: "2027-01-10T12:00:00Z", updatedAt: "2027-01-11T10:00:00Z" };
    const s = scoreEditStatus(score, weekOpen, new Date("2027-01-11T12:00:00Z"));
    assert.equal(s.canEdit, false);
    assert.equal(s.locked, true);
    assert.equal(s.reason, "edit-expired");
  });

  it("locks when the two-week entry window is closed, even inside 24 hours", () => {
    const s = scoreEditStatus({ submittedAt: "2027-01-10T12:00:00Z" }, weekClosed, new Date("2027-01-10T13:00:00Z"));
    assert.equal(s.canEdit, false);
    assert.equal(s.reason, "week-locked");
  });
});
