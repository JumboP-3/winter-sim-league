/** Best-ball scoring, stroke allocation, handicaps, and season standings. */

export const DEFAULT_SETTINGS = {
  recentRounds: 5,
  bestCount: 3,
  allowancePercent: 100,
  drops: 3,
  minWeeksCounted: 1,
  entryDays: 14,
  timezone: "America/New_York",
};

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

export function playingHandicap(leagueHcp) {
  if (leagueHcp == null || Number.isNaN(Number(leagueHcp))) return 0;
  return Math.round(Number(leagueHcp));
}

/**
 * Differentials: most recent `recentRounds`, then the best (lowest) `bestCount`.
 * League handicap = average of those × allowancePercent / 100, one decimal.
 */
export function computeLeagueHandicap(differentials, settings = DEFAULT_SETTINGS) {
  const recent = (settings.recentRounds ?? DEFAULT_SETTINGS.recentRounds) | 0;
  const best = (settings.bestCount ?? DEFAULT_SETTINGS.bestCount) | 0;
  const pct = Number(settings.allowancePercent ?? DEFAULT_SETTINGS.allowancePercent);
  const nums = (differentials || []).filter((d) => Number.isFinite(d));
  if (!nums.length || best <= 0) return null;
  const window = nums.slice(-Math.max(recent, 1));
  const used = [...window].sort((a, b) => a - b).slice(0, Math.min(best, window.length));
  const avg = used.reduce((s, n) => s + n, 0) / used.length;
  const raw = avg * (Number.isFinite(pct) ? pct : 100) / 100;
  return Math.round(raw * 10) / 10;
}

/** Effective handicap: commissioner override, else computed, else starting. */
export function effectiveHandicap({ override, computed, starting }) {
  if (override != null && Number.isFinite(Number(override))) return Number(override);
  if (computed != null && Number.isFinite(Number(computed))) return computed;
  if (starting != null && Number.isFinite(Number(starting))) return Number(starting);
  return 0;
}

/**
 * holes: [{ par, si, p1, p2 }] strokes may be null.
 * Returns per-hole and team totals for gross and net best ball.
 */
export function scoreBestBall(holes, p1Hcp, p2Hcp) {
  const sis = holes.map((h) => h.si);
  const play1 = playingHandicap(p1Hcp);
  const play2 = playingHandicap(p2Hcp);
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

/**
 * Drop the worst (highest net-to-par) weeks, up to `drops`, but always keep
 * at least `minWeeksCounted` opened weeks in the total once any have opened.
 * A missed week is treated as worse than any posted score (netToPar = +99).
 */
export const MISS_TO_PAR = 99;

export function effectiveDrops(openedWeeks, drops = 3, minWeeksCounted = 1) {
  const n = openedWeeks | 0;
  const d = drops | 0;
  const keep = Math.max(0, minWeeksCounted | 0);
  if (n <= 0 || d <= 0) return 0;
  return Math.min(d, Math.max(0, n - keep));
}

/**
 * results: [{ weekId, netToPar, grossToPar, missed }]
 * openedWeeks: number of weeks that have opened (including misses).
 */
export function seasonTotal(results, openedWeeks, settings = DEFAULT_SETTINGS) {
  const drops = effectiveDrops(
    openedWeeks,
    settings.drops ?? DEFAULT_SETTINGS.drops,
    settings.minWeeksCounted ?? DEFAULT_SETTINGS.minWeeksCounted,
  );
  const rows = (results || []).map((r) => ({
    ...r,
    missed: Boolean(r.missed || r.netToPar == null),
    netToPar: r.missed || r.netToPar == null ? MISS_TO_PAR : Number(r.netToPar),
    grossToPar: r.missed || r.grossToPar == null ? MISS_TO_PAR : Number(r.grossToPar),
  }));
  const worstFirst = [...rows].sort((a, b) => {
    if (a.missed !== b.missed) return a.missed ? -1 : 1;
    return b.netToPar - a.netToPar || b.grossToPar - a.grossToPar;
  });
  const droppedIds = new Set(worstFirst.slice(0, drops).map((r) => r.weekId));
  const counted = rows.filter((r) => !droppedIds.has(r.weekId));
  const net = counted.reduce((s, r) => s + r.netToPar, 0);
  const gross = counted.reduce((s, r) => s + r.grossToPar, 0);
  return {
    drops,
    droppedWeekIds: [...droppedIds],
    countedWeekIds: counted.map((r) => r.weekId),
    netToPar: net,
    grossToPar: gross,
    weeksCounted: counted.length,
    missesCounted: counted.filter((r) => r.missed).length,
  };
}

export function rankTeams(teamTotals) {
  return [...teamTotals].sort((a, b) => {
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

export function nineFromCourse(course, side) {
  const holes = course?.holes || [];
  if (side === "back" && holes.length >= 18) return holes.slice(9, 18);
  if (side === "front" && holes.length >= 9) return holes.slice(0, 9);
  if (holes.length >= 9) return holes.slice(0, 9);
  return holes;
}

export function holeParTotal(holes) {
  return (holes || []).reduce((s, h) => s + (Number(h.par) || 0), 0);
}
