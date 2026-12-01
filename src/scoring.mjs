/** Best-ball scoring, stroke allocation, handicaps, and season standings. */

export const DEFAULT_SETTINGS = {
  recentRounds: 5,
  bestCount: 3,
  allowancePercent: 80,
  minLeagueRounds: 5,
  drops: 3,
  dropStartWeek: 8,
  minWeeksCounted: 1,
  entryDays: 14,
  timezone: "America/New_York",
  leagueName: "GBMO Winter Sim League",
};

/** Official PGA Tour regular-event FedEx Cup points, 1st = 500. */
export const FEDEX_REGULAR_POINTS = [
  500, 300, 190, 135, 110, 100, 90, 85, 80, 75,
  70, 65, 60, 57, 55, 53, 51, 49, 47, 45,
  43, 41, 39, 37, 35.5, 34, 32.5, 31, 29.5, 28,
  26.5, 25, 23.5, 22, 21, 20, 19, 18, 17, 16,
  15, 14, 13, 12, 11, 10.5, 10, 9.5, 9, 8.5,
  8, 7.5, 7, 6.5, 6, 5.8, 5.6, 5.4, 5.2, 5,
  4.8, 4.6, 4.4, 4.2, 4, 3.8, 3.6, 3.4, 3.2, 3,
  2.9, 2.8, 2.7, 2.6, 2.5, 2.4, 2.3, 2.2, 2.1, 2,
  1.9, 1.8, 1.7, 1.6, 1.5,
];

function round1(n) {
  return Math.round(n * 10) / 10;
}

/** Strokes a player receives on one hole, given a 9-hole playing handicap. */
export function strokesOnHole(playingHcp, strokeIndex, strokeIndexes) {
  const indexes = (strokeIndexes || []).filter((n) => Number.isFinite(n));
  if (!indexes.length || !Number.isFinite(playingHcp) || playingHcp === 0) return 0;
  const holeCount = indexes.length;
  const hardest = [...indexes].sort((a, b) => a - b);
  const rank = hardest.indexOf(strokeIndex) + 1; // 1 = hardest of this nine
  if (rank <= 0) return 0;

  if (playingHcp > 0) {
    const full = Math.floor(playingHcp / holeCount);
    const rem = playingHcp % holeCount;
    return full + (rank <= rem ? 1 : 0);
  }
  const plus = -playingHcp;
  const full = Math.floor(plus / holeCount);
  const rem = plus % holeCount;
  const easiestRank = holeCount - rank + 1; // 1 = easiest
  const n = full + (easiestRank <= rem ? 1 : 0);
  return n === 0 ? 0 : -n;
}

/** Rounded 9-hole playing handicap. For an 18-hole week, strokes are doubled. */
export function playingHandicap(leagueHcp, holeCount = 9) {
  if (leagueHcp == null || Number.isNaN(Number(leagueHcp))) return 0;
  const nine = Math.round(Number(leagueHcp));
  const n = Number(holeCount) || 9;
  return n >= 18 ? nine * 2 : nine;
}

export function applyAllowance(raw, percent = DEFAULT_SETTINGS.allowancePercent) {
  if (raw == null || !Number.isFinite(Number(raw))) return null;
  const pct = Number.isFinite(Number(percent)) ? Number(percent) : DEFAULT_SETTINGS.allowancePercent;
  return round1(Number(raw) * pct / 100);
}

/**
 * Differentials: most recent `recentRounds`, then the best (lowest) `bestCount`.
 * Returns the raw average (no allowance) to one decimal, or null.
 */
export function computeLeagueHandicap(differentials, settings = DEFAULT_SETTINGS) {
  const recent = (settings.recentRounds ?? DEFAULT_SETTINGS.recentRounds) | 0;
  const best = (settings.bestCount ?? DEFAULT_SETTINGS.bestCount) | 0;
  const nums = (differentials || []).filter((d) => Number.isFinite(d));
  if (!nums.length || best <= 0) return null;
  const window = nums.slice(-Math.max(recent, 1));
  const used = [...window].sort((a, b) => a - b).slice(0, Math.min(best, window.length));
  const avg = used.reduce((s, n) => s + n, 0) / used.length;
  return round1(avg);
}

/** How many starting-handicap "phantom" rounds to seed the window with. Adjustable via settings. */
export function phantomCount(settings = DEFAULT_SETTINGS) {
  const n = settings.phantomRounds ?? settings.minLeagueRounds ?? DEFAULT_SETTINGS.minLeagueRounds;
  return Math.max(0, n | 0);
}

/**
 * The starting 9-hole handicap is treated as `phantomCount` identical differentials
 * (oldest first). Each posted league differential replaces the oldest remaining
 * phantom. After that many league rounds, the window is fully league-based.
 */
export function blendedDifferentials(starting, league = [], settings = DEFAULT_SETTINGS) {
  const count = phantomCount(settings);
  const rounds = (league || []).filter((d) => Number.isFinite(d));
  const start = starting != null && Number.isFinite(Number(starting)) ? Number(starting) : null;
  const phantomsLeft = start == null ? 0 : Math.max(0, count - rounds.length);
  const phantoms = start == null ? [] : Array(phantomsLeft).fill(start);
  return [...phantoms, ...rounds];
}

/**
 * Effective 9-hole handicap after the 80% (or settings) allowance.
 * Commissioner override wins. Otherwise the starting handicap is blended in as
 * phantom differentials (see blendedDifferentials), then best-of-recent is taken
 * and the allowance is applied. The allowance also applies to an override.
 *
 * Pass `{ override, starting, league }` where `league` is posted league differentials.
 */
export function effectiveHandicap(
  { override, starting, league = [] } = {},
  settings = DEFAULT_SETTINGS,
) {
  const pct = settings.allowancePercent ?? DEFAULT_SETTINGS.allowancePercent;
  if (override != null && Number.isFinite(Number(override))) {
    return applyAllowance(Number(override), pct) ?? 0;
  }
  const raw = computeLeagueHandicap(blendedDifferentials(starting, league, settings), settings);
  if (raw == null) return 0;
  return applyAllowance(raw, pct) ?? 0;
}

export function handicapSource({ override, starting, league = [] } = {}, settings = DEFAULT_SETTINGS) {
  if (override != null && Number.isFinite(Number(override))) return "override";
  const rounds = (league || []).filter((d) => Number.isFinite(d));
  const start = starting != null && Number.isFinite(Number(starting)) ? Number(starting) : null;
  const left = start == null ? 0 : Math.max(0, phantomCount(settings) - rounds.length);
  if (rounds.length && left > 0) return "blended";
  if (rounds.length && left === 0) return "league";
  if (start != null) return "starting";
  return "zero";
}

/**
 * holes: [{ par, si, p1, p2 }] strokes may be null.
 * Returns per-hole and team totals for gross and net best ball.
 */
export function scoreBestBall(holes, p1Hcp, p2Hcp) {
  const sis = holes.map((h) => h.si);
  const play1 = playingHandicap(p1Hcp, holes.length);
  const play2 = playingHandicap(p2Hcp, holes.length);
  const detail = [];
  let gross = 0;
  let net = 0;
  let parTotal = 0;
  let holesPosted = 0;

  for (const h of holes) {
    const s1 = strokesOnHole(play1, h.si, sis);
    const s2 = strokesOnHole(play2, h.si, sis);
    const g1 = finiteOrNull(h.p1);
    const g2 = finiteOrNull(h.p2);
    const n1 = g1 == null ? null : g1 - s1;
    const n2 = g2 == null ? null : g2 - s2;
    const teamGross = minPresent(g1, g2);
    const teamNet = minPresent(n1, n2);
    const par = Number(h.par) || 0;
    if (teamGross != null) {
      gross += teamGross;
      net += teamNet;
      parTotal += par;
      holesPosted += 1;
    }
    detail.push({
      par,
      si: h.si,
      p1Gross: g1,
      p2Gross: g2,
      p1Net: n1,
      p2Net: n2,
      p1Strokes: s1,
      p2Strokes: s2,
      teamGross,
      teamNet,
    });
  }

  const complete = holesPosted === holes.length && holes.length > 0;
  return {
    holes: detail,
    p1Playing: play1,
    p2Playing: play2,
    teamGross: complete ? gross : null,
    teamNet: complete ? net : null,
    par: complete ? parTotal : holes.reduce((s, h) => s + (Number(h.par) || 0), 0),
    grossToPar: complete ? gross - parTotal : null,
    netToPar: complete ? net - parTotal : null,
    holesPosted,
    complete,
  };
}

function finiteOrNull(v) {
  if (v == null || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

function minPresent(a, b) {
  if (a == null && b == null) return null;
  if (a == null) return b;
  if (b == null) return a;
  return Math.min(a, b);
}

export function entryDeadline(opensAt, entryDays = 14) {
  const start = new Date(opensAt);
  if (Number.isNaN(start.getTime())) return null;
  return new Date(start.getTime() + entryDays * 24 * 60 * 60 * 1000);
}

export function weekEntryStatus(week, now = new Date(), entryDays = 14) {
  const opens = new Date(week.opensAt);
  const deadline = entryDeadline(week.opensAt, entryDays);
  if (Number.isNaN(opens.getTime()) || !deadline) {
    return { open: false, locked: true, reason: "invalid-date", opensAt: week.opensAt, deadline: null };
  }
  if (week.lockOverride === "locked") {
    return { open: false, locked: true, reason: "commissioner-lock", opensAt: week.opensAt, deadline: deadline.toISOString() };
  }
  if (week.lockOverride === "open") {
    return { open: true, locked: false, reason: "commissioner-open", opensAt: week.opensAt, deadline: deadline.toISOString() };
  }
  if (now < opens) {
    return { open: false, locked: true, reason: "not-open", opensAt: week.opensAt, deadline: deadline.toISOString() };
  }
  if (now >= deadline) {
    return { open: false, locked: true, reason: "window-closed", opensAt: week.opensAt, deadline: deadline.toISOString() };
  }
  return { open: true, locked: false, reason: "in-window", opensAt: week.opensAt, deadline: deadline.toISOString() };
}


/** Hours a team can edit a scorecard after the first submission. */
export const SCORE_EDIT_HOURS = 24;

/**
 * Player edit window: still inside the week's entry window, and within
 * 24 hours of the first submission. Later saves do not move the clock.
 * Commissioners bypass this in the API; this helper describes the player rule.
 */
export function scoreEditStatus(score, weekStatus, now = new Date()) {
  const submittedRaw = score?.submittedAt || score?.submitted_at || null;
  const submitted = submittedRaw ? new Date(submittedRaw) : null;
  const validSubmitted = submitted && !Number.isNaN(submitted.getTime());
  const weekOpen = Boolean(weekStatus?.open);
  if (!validSubmitted) {
    return {
      canEdit: weekOpen,
      locked: !weekOpen,
      reason: weekOpen ? "new" : "week-locked",
      editableUntil: null,
    };
  }
  const until = new Date(submitted.getTime() + SCORE_EDIT_HOURS * 60 * 60 * 1000);
  const within24 = now < until;
  const canEdit = weekOpen && within24;
  let reason = "in-edit-window";
  if (!weekOpen) reason = "week-locked";
  else if (!within24) reason = "edit-expired";
  return {
    canEdit,
    locked: !canEdit,
    reason,
    editableUntil: until.toISOString(),
  };
}

/** Kept for older tests and display of unfinished cards; misses are 0 points. */
export const MISS_TO_PAR = 99;

/**
 * Drops stay at 0 until `dropStartWeek` weeks have opened, then the full
 * drop count applies (capped at the number of opened weeks).
 */
export function effectiveDrops(openedWeeks, settings = DEFAULT_SETTINGS) {
  const n = openedWeeks | 0;
  const d = (settings && typeof settings === "object" ? settings.drops : settings) ?? DEFAULT_SETTINGS.drops;
  const start = (settings && typeof settings === "object"
    ? (settings.dropStartWeek ?? DEFAULT_SETTINGS.dropStartWeek)
    : arguments[2]) ?? DEFAULT_SETTINGS.dropStartWeek;
  if (n <= 0 || d <= 0 || n < (start | 0)) return 0;
  return Math.min(d | 0, n);
}

export function pointsForPlace(place, { double = false } = {}) {
  const i = (place | 0) - 1;
  if (i < 0 || i >= FEDEX_REGULAR_POINTS.length) return 0;
  const pts = FEDEX_REGULAR_POINTS[i];
  return double ? round1(pts * 2) : pts;
}

/**
 * Award FedEx-style points by finish among teams that posted a complete card.
 * Ties split the average of the points for the tied places. Missed weeks get 0.
 * `double` is used for The Masters (final week).
 */
export function awardWeekPoints(results, { double = false } = {}) {
  const rows = (results || []).map((r) => ({
    ...r,
    missed: Boolean(r.missed || r.netToPar == null),
  }));
  const posted = rows
    .filter((r) => !r.missed)
    .sort((a, b) => {
      if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
      const ga = a.grossToPar ?? 0;
      const gb = b.grossToPar ?? 0;
      if (ga !== gb) return ga - gb;
      return String(a.name || a.teamId || "").localeCompare(String(b.name || b.teamId || ""));
    });

  const awards = new Map();
  let i = 0;
  while (i < posted.length) {
    let j = i + 1;
    while (j < posted.length && sameFinish(posted[i], posted[j])) j += 1;
    const startPlace = i + 1;
    const endPlace = j;
    let sum = 0;
    for (let p = startPlace; p <= endPlace; p += 1) sum += pointsForPlace(p, { double });
    const share = round1(sum / (endPlace - startPlace + 1));
    const tied = endPlace > startPlace;
    for (let k = i; k < j; k += 1) {
      awards.set(keyOf(posted[k]), {
        teamId: posted[k].teamId,
        place: startPlace,
        tied,
        points: share,
      });
    }
    i = j;
  }

  return rows.map((r) => {
    const awarded = awards.get(keyOf(r));
    if (r.missed || !awarded) {
      return { teamId: r.teamId, missed: true, place: null, tied: false, points: 0, netToPar: r.netToPar ?? null, grossToPar: r.grossToPar ?? null };
    }
    return { ...r, missed: false, place: awarded.place, tied: awarded.tied, points: awarded.points };
  });
}

function keyOf(r) {
  return r.teamId != null ? String(r.teamId) : String(r.name || "");
}

function sameFinish(a, b) {
  return a.netToPar === b.netToPar && (a.grossToPar ?? 0) === (b.grossToPar ?? 0);
}

/**
 * results: [{ weekId, points, netToPar, grossToPar, missed }]
 * Lowest point weeks are dropped once drops kick in. A missed week is 0 points.
 */
export function seasonTotal(results, openedWeeks, settings = DEFAULT_SETTINGS) {
  const drops = effectiveDrops(openedWeeks, settings);
  const rows = (results || []).map((r) => ({
    ...r,
    missed: Boolean(r.missed || r.points == null && r.netToPar == null),
    points: r.missed || r.points == null ? 0 : Number(r.points),
    netToPar: r.missed || r.netToPar == null ? 0 : Number(r.netToPar),
    grossToPar: r.missed || r.grossToPar == null ? 0 : Number(r.grossToPar),
  }));
  const worstFirst = [...rows].sort((a, b) => {
    if (a.points !== b.points) return a.points - b.points;
    if (a.missed !== b.missed) return a.missed ? -1 : 1;
    return b.netToPar - a.netToPar;
  });
  const droppedIds = new Set(worstFirst.slice(0, drops).map((r) => r.weekId));
  const counted = rows.filter((r) => !droppedIds.has(r.weekId));
  const points = round1(counted.reduce((s, r) => s + r.points, 0));
  const net = counted.reduce((s, r) => s + r.netToPar, 0);
  const gross = counted.reduce((s, r) => s + r.grossToPar, 0);
  return {
    drops,
    droppedWeekIds: [...droppedIds],
    countedWeekIds: counted.map((r) => r.weekId),
    points,
    netToPar: net,
    grossToPar: gross,
    weeksCounted: counted.length,
    missesCounted: counted.filter((r) => r.missed).length,
  };
}

export function rankTeams(teamTotals) {
  return [...teamTotals].sort((a, b) => {
    const pa = Number(a.points) || 0;
    const pb = Number(b.points) || 0;
    if (pa !== pb) return pb - pa;
    if (a.netToPar !== b.netToPar) return a.netToPar - b.netToPar;
    if (a.grossToPar !== b.grossToPar) return a.grossToPar - b.grossToPar;
    return String(a.name || "").localeCompare(String(b.name || ""));
  }).map((t, i) => ({ ...t, rank: i + 1 }));
}

export function formatToPar(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n === 0) return "E";
  if (n > 0) return `+${n}`;
  return String(n);
}

export function formatPoints(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  const r = round1(n);
  return Number.isInteger(r) ? String(r) : r.toFixed(1);
}

export function nineFromCourse(course, side) {
  const holes = (course?.holes || []).map((h, i) => ({ number: h.number || i + 1, ...h }));
  if (side === "18" || side === "all") return holes.slice();
  if (side === "back" && holes.length >= 18) return holes.slice(9, 18);
  if (side === "front" && holes.length >= 9) return holes.slice(0, 9);
  if (holes.length >= 9) return holes.slice(0, 9);
  return holes;
}

/** Overlay commissioner par/SI fixes. Keys may be 1-based hole numbers or a list of {hole, par, si}. */
export function applyHoleOverrides(holes, overrides) {
  if (!overrides) return (holes || []).map((h) => ({ ...h }));
  return (holes || []).map((h, i) => {
    const holeNo = Number(h.number) || i + 1;
    let o = null;
    if (Array.isArray(overrides)) {
      o = overrides.find((x) => Number(x?.hole) === holeNo || Number(x?.number) === holeNo || Number(x?.index) === i);
    } else if (overrides && typeof overrides === "object") {
      o = overrides[holeNo] || overrides[String(holeNo)] || overrides[i] || overrides[String(i)] || null;
    }
    if (!o) return { ...h };
    const next = { ...h };
    if (o.par != null && Number.isFinite(Number(o.par))) next.par = Number(o.par);
    if (o.si != null && Number.isFinite(Number(o.si))) next.si = Number(o.si);
    return next;
  });
}

export function findTee(tees, name) {
  const list = tees || [];
  if (!list.length) return null;
  if (name) {
    const want = String(name).toLowerCase();
    const exact = list.find((t) => String(t.name).toLowerCase() === want);
    if (exact) return exact;
  }
  return null;
}

/**
 * Holes actually played for a week: course card, commissioner par/SI overrides,
 * selected tee yardages, then sliced to the front 9, back 9, or full 18.
 */
export function playedHoles(course, week = {}) {
  const overridden = applyHoleOverrides(course?.holes || [], week.holeOverrides ?? week.hole_overrides);
  const teeName = week.teeName || week.tee_name || course?.defaultTee || course?.default_tee;
  const tee = findTee(course?.tees, teeName);
  const withYards = overridden.map((h, i) => ({
    number: h.number || i + 1,
    par: h.par,
    si: h.si,
    yards: tee?.yards?.[i] != null && Number.isFinite(Number(tee.yards[i])) ? Number(tee.yards[i]) : (h.yards ?? null),
  }));
  return nineFromCourse({ holes: withYards }, week.side);
}

export function teeYardTotal(tee, side) {
  if (!tee) return null;
  const yards = tee.yards || [];
  if (side === "back" && yards.length >= 18) {
    const n = yards.slice(9, 18).reduce((s, y) => s + (Number(y) || 0), 0);
    return n || null;
  }
  if ((side === "front" || side === "nine") && yards.length >= 9) {
    const n = yards.slice(0, 9).reduce((s, y) => s + (Number(y) || 0), 0);
    return n || (side === "nine" ? (tee.total ?? null) : null);
  }
  if (side === "18" || side === "all" || !side) {
    if (tee.total != null && Number.isFinite(Number(tee.total))) return Number(tee.total);
    if (yards.length) return yards.reduce((s, y) => s + (Number(y) || 0), 0);
  }
  return tee.total ?? null;
}

/**
 * 9-hole differentials from a posted card. An 18-hole round becomes two nines
 * (front and back), each counted separately in the handicap.
 */
export function cardDifferentials(holes, scores) {
  const pars = (holes || []).map((h) => Number(h.par) || 0);
  if (!pars.length) return [];
  const stk = (scores || []).map((s) => (s == null || s === "" ? null : Number(s)));
  if (stk.length < pars.length) return [];
  const used = stk.slice(0, pars.length);
  if (used.some((s) => !Number.isFinite(s))) return [];
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  if (pars.length >= 18) {
    return [sum(used.slice(0, 9)) - sum(pars.slice(0, 9)), sum(used.slice(9, 18)) - sum(pars.slice(9, 18))];
  }
  return [sum(used) - sum(pars)];
}

export function holeParTotal(holes) {
  return (holes || []).reduce((s, h) => s + (Number(h.par) || 0), 0);
}
