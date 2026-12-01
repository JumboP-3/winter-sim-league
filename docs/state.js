import {
  DEFAULT_SETTINGS,
  computeLeagueHandicap,
  blendedDifferentials,
  effectiveHandicap,
  handicapSource,
  phantomCount,
  scoreBestBall,
  weekEntryStatus,
  seasonTotal,
  rankTeams,
  awardWeekPoints,
  nineFromCourse,
  holeParTotal,
  playedHoles,
  findTee,
  teeYardTotal,
  cardDifferentials,
  formatPoints as formatPts,
} from "./scoring.js?v=9dec2e1-20261201T181458Z";

export function buildPlayerHandicaps(users, weeks, scores, settings) {
  const map = {};
  for (const u of users) {
    const startingScores = u.startingScores || [];
    const seed = startingScores
      .map((r) => {
        if (!Number.isFinite(Number(r.score))) return null;
        const par = Number.isFinite(Number(r.par)) ? Number(r.par) : 36;
        return Number(r.score) - par;
      })
      .filter((d) => d != null);
    const league = [];
    for (const week of weeks) {
      const sc = scores.find((s) => s.weekId === week.id && s.teamId === u.teamId);
      if (!sc) continue;
      const entry = (sc.payload?.players || []).find((p) => p.id === u.id);
      if (!entry || !Array.isArray(entry.holes)) continue;
      const diffs = cardDifferentials(week.nine, entry.holes);
      if (!diffs.length) continue;
      league.push(...diffs);
    }
    const derivedStarting = u.startingHandicap != null && Number.isFinite(Number(u.startingHandicap))
      ? Number(u.startingHandicap)
      : computeLeagueHandicap(seed, settings);
    const args = {
      override: u.handicapOverride,
      starting: derivedStarting,
      league,
    };
    const diffs = blendedDifferentials(derivedStarting, league, settings);
    const raw = computeLeagueHandicap(diffs, settings);
    const value = effectiveHandicap(args, settings);
    const phantomsLeft = derivedStarting == null ? 0 : Math.max(0, phantomCount(settings) - league.length);
    map[u.id] = {
      value,
      raw,
      computed: computeLeagueHandicap(league, settings),
      starting: derivedStarting,
      override: u.handicapOverride,
      source: handicapSource(args, settings),
      leagueRounds: league.length,
      phantomsLeft,
      differentials: diffs,
      playing: Math.round(value),
    };
  }
  return map;
}

function scorecardFor(week, team, score, hcps) {
  const players = team.players || [];
  const p1 = players[0] || null;
  const p2 = players[1] || null;
  const stored = score?.payload?.players || [];
  const holesOf = (player) => {
    if (!player) return Array(week.nine.length).fill(null);
    const row = stored.find((p) => p.id === player.id);
    return week.nine.map((_, i) => (row?.holes?.[i] != null ? Number(row.holes[i]) : null));
  };
  const p1holes = holesOf(p1);
  const p2holes = holesOf(p2);
  const p1h = p1 ? hcps[p1.id]?.value ?? 0 : 0;
  const p2h = p2 ? hcps[p2.id]?.value ?? 0 : 0;
  const scored = scoreBestBall(
    week.nine.map((h, i) => ({ par: h.par, si: h.si, p1: p1holes[i], p2: p2holes[i] })),
    p1h,
    p2h,
  );
  return {
    weekId: week.id,
    teamId: team.id,
    teamName: team.name,
    players: [p1, p2].filter(Boolean).map((p, idx) => ({
      id: p.id,
      name: p.name,
      handicap: idx === 0 ? p1h : p2h,
      playing: idx === 0 ? scored.p1Playing : scored.p2Playing,
      holes: idx === 0 ? p1holes : p2holes,
    })),
    result: scored,
    submittedBy: score?.submittedBy || null,
    submittedAt: score?.submittedAt || score?.submitted_at || null,
    updatedAt: score?.updatedAt || null,
    missed: !score || !scored.complete,
  };
}

export function buildPublicState({ settings, teams, players, courses, weeks, scores, now = new Date() }) {
  const s = {
    ...DEFAULT_SETTINGS,
    ...settings,
  };
  weeks = [...(weeks || [])].sort((a, b) => {
    const ta = new Date(a.opensAt || a.opens_at || 0).getTime();
    const tb = new Date(b.opensAt || b.opens_at || 0).getTime();
    if (Number.isFinite(ta) && Number.isFinite(tb) && ta !== tb) return ta - tb;
    return String(a.label || "").localeCompare(String(b.label || ""), undefined, { numeric: true });
  });
  const weeksView = weeks.map((w) => {
    const course = courses.find((c) => c.id === w.courseId);
    const teeName = w.teeName || w.tee_name || course?.defaultTee || course?.default_tee || null;
    const holeOverrides = w.holeOverrides ?? w.hole_overrides ?? null;
    const nine = playedHoles(course, { side: w.side, teeName, holeOverrides });
    const tee = findTee(course?.tees, teeName);
    return {
      id: w.id,
      label: w.label,
      opensAt: w.opensAt,
      courseId: w.courseId,
      courseName: course?.name || "",
      side: w.side,
      lockOverride: w.lockOverride ?? null,
      isMasters: Boolean(w.isMasters),
      isExample: Boolean(w.isExample),
      teeName,
      tee,
      teeYards: teeYardTotal(tee, w.side),
      holeOverrides,
      nine,
      par: holeParTotal(nine),
      slug: course?.slug || null,
      location: course?.location || null,
      photo: course?.photo || null,
      photoCredit: course?.photoCredit || course?.photo_credit || null,
      sources: course?.sources || [],
      verification: course?.verification || course?.verified || null,
      verificationNote: course?.verificationNote || course?.verification_note || null,
    };
  });
  const teamViews = teams.map((t) => ({
    id: t.id,
    name: t.name,
    isExample: Boolean(t.isExample),
    players: players.filter((p) => p.teamId === t.id).map((p) => ({ id: p.id, name: p.name })),
  }));
  const userRows = players.map((p) => ({
    id: p.id,
    teamId: p.teamId,
    startingScores: p.startingScores || [],
    startingHandicap: p.startingHandicap,
    handicapOverride: p.handicapOverride,
  }));
  const hcps = buildPlayerHandicaps(userRows, weeksView, scores, s);
  const weekViews = weeksView.map((week) => {
    const status = weekEntryStatus(week, now, s.entryDays ?? 14);
    const field = teamViews.map((team) => {
      const score = scores.find((x) => x.weekId === week.id && x.teamId === team.id);
      return { ...scorecardFor(week, team, score, hcps), status };
    });
    return { ...week, status, field };
  });
  const opened = weeksView.filter((w) => new Date(w.opensAt) <= now);
  const weekAwards = {};
  for (const view of weekViews) {
    const awarded = awardWeekPoints(
      (view.field || []).map((c) => ({
        teamId: c.teamId,
        name: c.teamName,
        missed: c.missed,
        netToPar: c.result?.netToPar,
        grossToPar: c.result?.grossToPar,
      })),
      { double: Boolean(view.isMasters) },
    );
    weekAwards[view.id] = Object.fromEntries(awarded.map((a) => [a.teamId, a]));
    view.field = (view.field || []).map((c) => ({
      ...c,
      points: weekAwards[view.id][c.teamId]?.points ?? 0,
      place: weekAwards[view.id][c.teamId]?.place ?? null,
      tied: Boolean(weekAwards[view.id][c.teamId]?.tied),
    }));
  }
  const standings = rankTeams(
    teamViews.map((team) => {
      const results = opened.map((week) => {
        const view = weekViews.find((x) => x.id === week.id);
        const card = view.field.find((c) => c.teamId === team.id);
        const award = weekAwards[week.id]?.[team.id] || {};
        return {
          weekId: week.id,
          missed: !card || card.missed,
          netToPar: card && !card.missed ? card.result.netToPar : null,
          grossToPar: card && !card.missed ? card.result.grossToPar : null,
          points: award.points ?? 0,
          place: award.place ?? null,
          isMasters: Boolean(week.isMasters),
        };
      });
      const total = seasonTotal(results, opened.length, s);
      return {
        teamId: team.id,
        name: team.name,
        players: team.players.map((p) => ({
          id: p.id,
          name: p.name,
          handicap: hcps[p.id]?.value ?? 0,
          playing: hcps[p.id]?.playing ?? 0,
        })),
        isExample: team.isExample,
        ...total,
        weekly: results.map((r) => ({
          weekId: r.weekId,
          missed: r.missed,
          netToPar: r.netToPar,
          grossToPar: r.grossToPar,
          points: r.points,
          place: r.place,
          isMasters: r.isMasters,
          dropped: total.droppedWeekIds.includes(r.weekId),
        })),
      };
    }),
  );
  return {
    leagueName: s.leagueName || "GBMO Winter Sim League",
    settings: {
      recentRounds: s.recentRounds,
      bestCount: s.bestCount,
      allowancePercent: s.allowancePercent,
      minLeagueRounds: s.minLeagueRounds,
      drops: s.drops,
      dropStartWeek: s.dropStartWeek,
      minWeeksCounted: s.minWeeksCounted,
      entryDays: s.entryDays,
      timezone: s.timezone,
    },
    courses: courses.map((c) => ({
      id: c.id,
      name: c.name,
      holeCount: (c.holes || []).length,
      holes: c.holes,
      tees: c.tees || [],
      defaultTee: c.defaultTee || c.default_tee || null,
      slug: c.slug || null,
      location: c.location || null,
      photo: c.photo || null,
      photoCredit: c.photoCredit || c.photo_credit || null,
      sources: c.sources || [],
      verification: c.verification || c.verified || null,
      verificationNote: c.verificationNote || c.verification_note || null,
      isExample: Boolean(c.isExample),
    })),
    weeks: weekViews,
    teams: teamViews.map((t) => ({ ...t, seats: t.players.length })),
    standings,
    handicaps: hcps,
    openedWeekCount: opened.length,
    serverTime: now.toISOString(),
  };
}

export function formatToPar(n) {
  if (n == null || !Number.isFinite(n)) return "—";
  if (n === 0) return "E";
  if (n > 0) return `+${n}`;
  return String(n);
}

export function formatPoints(n) {
  return formatPts(n);
}

export function formatWhen(iso, tz = "America/New_York") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

export function formatWhenTime(iso, tz = "America/New_York") {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  }).format(d);
}
