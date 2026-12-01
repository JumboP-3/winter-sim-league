import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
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
} from "./scoring.mjs";
import { joinCode, newId } from "./auth.mjs";

export function openDb(dbPath) {
  fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  const db = new DatabaseSync(dbPath);
  db.exec("PRAGMA journal_mode = WAL;");
  db.exec("PRAGMA foreign_keys = ON;");
  migrate(db);
  return db;
}

function migrate(db) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS teams (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      join_code TEXT NOT NULL UNIQUE,
      is_example INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE,
      username TEXT UNIQUE,
      password_hash TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'player',
      team_id TEXT REFERENCES teams(id) ON DELETE SET NULL,
      starting_handicap REAL,
      starting_scores TEXT,
      handicap_override REAL,
      must_reset INTEGER NOT NULL DEFAULT 0,
      is_example INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS courses (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      holes TEXT NOT NULL,
      is_example INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS weeks (
      id TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      opens_at TEXT NOT NULL,
      course_id TEXT NOT NULL REFERENCES courses(id),
      side TEXT NOT NULL,
      lock_override TEXT,
      is_example INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS scores (
      id TEXT PRIMARY KEY,
      week_id TEXT NOT NULL REFERENCES weeks(id) ON DELETE CASCADE,
      team_id TEXT NOT NULL REFERENCES teams(id) ON DELETE CASCADE,
      payload TEXT NOT NULL,
      submitted_by TEXT,
      submitted_at TEXT,
      updated_at TEXT NOT NULL,
      UNIQUE(week_id, team_id)
    );
  `);
  const cols = db.prepare("PRAGMA table_info(users)").all().map((c) => c.name);
  if (!cols.includes("username")) db.exec("ALTER TABLE users ADD COLUMN username TEXT;");
  if (!cols.includes("must_reset")) db.exec("ALTER TABLE users ADD COLUMN must_reset INTEGER NOT NULL DEFAULT 0;");
  db.exec(`
    UPDATE users
      SET username = lower(substr(email, 1, instr(email, '@') - 1))
      WHERE (username IS NULL OR username = '') AND email IS NOT NULL AND instr(email, '@') > 1;
    CREATE UNIQUE INDEX IF NOT EXISTS users_username_uq ON users(username);
  `);
  const weekCols = db.prepare("PRAGMA table_info(weeks)").all().map((c) => c.name);
  if (!weekCols.includes("is_masters")) db.exec("ALTER TABLE weeks ADD COLUMN is_masters INTEGER NOT NULL DEFAULT 0;");
  if (!weekCols.includes("tee_name")) db.exec("ALTER TABLE weeks ADD COLUMN tee_name TEXT;");
  const scoreCols = db.prepare("PRAGMA table_info(scores)").all().map((c) => c.name);
  if (!scoreCols.includes("submitted_at")) {
    db.exec("ALTER TABLE scores ADD COLUMN submitted_at TEXT;");
    db.exec("UPDATE scores SET submitted_at = updated_at WHERE submitted_at IS NULL;");
  }

  if (!weekCols.includes("hole_overrides")) db.exec("ALTER TABLE weeks ADD COLUMN hole_overrides TEXT;");
  const courseCols = db.prepare("PRAGMA table_info(courses)").all().map((c) => c.name);
  const courseAdds = {
    slug: "TEXT",
    location: "TEXT",
    tees: "TEXT",
    default_tee: "TEXT",
    photo: "TEXT",
    photo_credit: "TEXT",
    sources: "TEXT",
    verification: "TEXT",
    verification_note: "TEXT",
  };
  for (const [name, typ] of Object.entries(courseAdds)) {
    if (!courseCols.includes(name)) db.exec(`ALTER TABLE courses ADD COLUMN ${name} ${typ};`);
  }
}

function parseJson(v, fallback) {
  if (v == null || v === "") return fallback;
  if (typeof v !== "string") return v;
  try { return JSON.parse(v); } catch { return fallback; }
}

export function getSettings(db) {
  const rows = db.prepare("SELECT key, value FROM settings").all();
  const s = { ...DEFAULT_SETTINGS, leagueName: DEFAULT_SETTINGS.leagueName || "GBMO Winter Sim League" };
  for (const r of rows) {
    try {
      s[r.key] = JSON.parse(r.value);
    } catch {
      s[r.key] = r.value;
    }
  }
  return s;
}

export function setSettings(db, patch) {
  const stmt = db.prepare("INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value");
  for (const [k, v] of Object.entries(patch)) {
    stmt.run(k, JSON.stringify(v));
  }
  return getSettings(db);
}

export function nowIso(d = new Date()) {
  return d.toISOString();
}

export function listTeams(db) {
  const teams = db.prepare("SELECT * FROM teams ORDER BY name COLLATE NOCASE").all();
  const users = db.prepare("SELECT id, name, team_id, role, is_example FROM users").all();
  return teams.map((t) => ({
    ...t,
    players: users.filter((u) => u.team_id === t.id).map((u) => ({ id: u.id, name: u.name })),
  }));
}

export function teamById(db, id) {
  return listTeams(db).find((t) => t.id === id) || null;
}

export function userPublic(u) {
  if (!u) return null;
  return {
    id: u.id,
    email: u.email,
    username: u.username,
    name: u.name,
    mustReset: Boolean(u.must_reset),
    role: u.role,
    teamId: u.team_id,
    startingHandicap: u.starting_handicap,
    startingScores: u.starting_scores ? JSON.parse(u.starting_scores) : [],
    handicapOverride: u.handicap_override,
    isExample: Boolean(u.is_example),
  };
}

export function getUserByEmail(db, email) {
  return db.prepare("SELECT * FROM users WHERE email = ?").get(email) || null;
}

export function getUserByUsername(db, username) {
  return db.prepare("SELECT * FROM users WHERE lower(username) = lower(?)").get(username) || null;
}

export function getUserById(db, id) {
  return db.prepare("SELECT * FROM users WHERE id = ?").get(id) || null;
}

export function createTeam(db, { name, isExample = false }) {
  const trimmed = String(name || "").trim();
  if (trimmed.length < 2) throw bad("Team name must be at least 2 characters.");
  const existing = db.prepare("SELECT id FROM teams WHERE lower(name) = lower(?)").get(trimmed);
  if (existing) throw bad("That team name is already taken.");
  let code = joinCode();
  while (db.prepare("SELECT id FROM teams WHERE join_code = ?").get(code)) code = joinCode();
  const row = {
    id: newId(),
    name: trimmed,
    join_code: code,
    is_example: isExample ? 1 : 0,
    created_at: nowIso(),
  };
  db.prepare("INSERT INTO teams(id, name, join_code, is_example, created_at) VALUES(@id, @name, @join_code, @is_example, @created_at)").run(row);
  return teamById(db, row.id);
}

export function createUser(db, fields) {
  const row = {
    id: fields.id || newId(),
    email: fields.email || null,
    username: fields.username,
    password_hash: fields.password_hash,
    name: fields.name,
    role: fields.role || "player",
    team_id: fields.team_id || null,
    starting_handicap: fields.starting_handicap ?? null,
    starting_scores: fields.starting_scores ? JSON.stringify(fields.starting_scores) : null,
    handicap_override: fields.handicap_override ?? null,
    must_reset: fields.must_reset ? 1 : 0,
    is_example: fields.is_example ? 1 : 0,
    created_at: nowIso(),
  };
  db.prepare(`INSERT INTO users(id, email, username, password_hash, name, role, team_id, starting_handicap, starting_scores, handicap_override, must_reset, is_example, created_at)
    VALUES(@id, @email, @username, @password_hash, @name, @role, @team_id, @starting_handicap, @starting_scores, @handicap_override, @must_reset, @is_example, @created_at)`).run(row);
  return getUserById(db, row.id);
}

export function updateUser(db, id, patch) {
  const u = getUserById(db, id);
  if (!u) throw bad("Player not found.");
  const next = { ...u, ...patch, id };
  if (patch.starting_scores !== undefined) {
    next.starting_scores = patch.starting_scores == null ? null : JSON.stringify(patch.starting_scores);
  }
  db.prepare(`UPDATE users SET email=@email, username=@username, password_hash=@password_hash, name=@name, role=@role, team_id=@team_id,
    starting_handicap=@starting_handicap, starting_scores=@starting_scores, handicap_override=@handicap_override, must_reset=@must_reset
    WHERE id=@id`).run({
    id: next.id,
    email: next.email,
    username: next.username,
    password_hash: next.password_hash,
    name: next.name,
    role: next.role,
    team_id: next.team_id,
    starting_handicap: next.starting_handicap,
    starting_scores: next.starting_scores,
    handicap_override: next.handicap_override,
    must_reset: next.must_reset ? 1 : 0,
  });
  return getUserById(db, id);
}

export function setUserTeam(db, userId, teamId) {
  if (teamId) {
    const members = db.prepare("SELECT id FROM users WHERE team_id = ?").all(teamId);
    if (members.length >= 2 && !members.some((m) => m.id === userId)) {
      throw bad("That team already has two players.");
    }
  }
  db.prepare("UPDATE users SET team_id = ? WHERE id = ?").run(teamId, userId);
}

export function listCourses(db) {
  return db.prepare("SELECT * FROM courses ORDER BY name COLLATE NOCASE").all().map(parseCourse);
}

export function parseCourse(c) {
  return {
    ...c,
    holes: parseJson(c.holes, []),
    tees: parseJson(c.tees, []),
    photoCredit: parseJson(c.photo_credit, null),
    sources: parseJson(c.sources, []),
    verification: parseJson(c.verification, null),
    defaultTee: c.default_tee || null,
    slug: c.slug || null,
    location: c.location || null,
    photo: c.photo || null,
    verificationNote: c.verification_note || null,
    isExample: Boolean(c.is_example),
  };
}

export function createCourse(db, course) {
  const {
    name, holes, isExample = false, id, slug = null, location = null, tees = [],
    defaultTee = null, photo = null, photoCredit = null, sources = [],
    verification = null, verificationNote = null,
  } = course;
  validateCourseHoles(holes);
  const row = {
    id: id || newId(),
    name: String(name || "").trim(),
    holes: JSON.stringify(holes),
    is_example: isExample ? 1 : 0,
    created_at: nowIso(),
    slug,
    location,
    tees: JSON.stringify(tees || []),
    default_tee: defaultTee,
    photo,
    photo_credit: photoCredit ? JSON.stringify(photoCredit) : null,
    sources: JSON.stringify(sources || []),
    verification: verification ? JSON.stringify(verification) : null,
    verification_note: verificationNote,
  };
  if (row.name.length < 2) throw bad("Course name is required.");
  db.prepare(`INSERT INTO courses(id, name, holes, is_example, created_at, slug, location, tees, default_tee, photo, photo_credit, sources, verification, verification_note)
    VALUES(@id, @name, @holes, @is_example, @created_at, @slug, @location, @tees, @default_tee, @photo, @photo_credit, @sources, @verification, @verification_note)`).run(row);
  return parseCourse(db.prepare("SELECT * FROM courses WHERE id = ?").get(row.id));
}

export function updateCourse(db, id, { name, holes }) {
  const c = db.prepare("SELECT * FROM courses WHERE id = ?").get(id);
  if (!c) throw bad("Course not found.");
  const holesJson = holes ? (validateCourseHoles(holes), JSON.stringify(holes)) : c.holes;
  const nm = name != null ? String(name).trim() : c.name;
  db.prepare("UPDATE courses SET name = ?, holes = ? WHERE id = ?").run(nm, holesJson, id);
  return parseCourse(db.prepare("SELECT * FROM courses WHERE id = ?").get(id));
}

function validateCourseHoles(holes) {
  if (!Array.isArray(holes) || (holes.length !== 9 && holes.length !== 18)) {
    throw bad("A course must have 9 or 18 holes.");
  }
  const sis = new Set();
  for (let i = 0; i < holes.length; i++) {
    const par = Number(holes[i].par);
    const si = Number(holes[i].si);
    if (!Number.isInteger(par) || par < 3 || par > 6) throw bad(`Hole ${i + 1} needs a par of 3–6.`);
    if (!Number.isInteger(si) || si < 1 || si > holes.length) throw bad(`Hole ${i + 1} needs a stroke index from 1 to ${holes.length}.`);
    if (sis.has(si)) throw bad("Stroke indexes must be unique.");
    sis.add(si);
  }
}

export function listWeeks(db) {
  return db.prepare(`
    SELECT w.*, c.name AS course_name, c.holes AS course_holes,
      c.tees AS course_tees, c.default_tee AS course_default_tee, c.slug AS course_slug,
      c.location AS course_location, c.photo AS course_photo, c.photo_credit AS course_photo_credit,
      c.sources AS course_sources, c.verification AS course_verification,
      c.verification_note AS course_verification_note
    FROM weeks w JOIN courses c ON c.id = w.course_id
    ORDER BY w.opens_at ASC, w.created_at ASC
  `).all().map(parseWeek);
}

export function getWeek(db, id) {
  const w = db.prepare(`
    SELECT w.*, c.name AS course_name, c.holes AS course_holes,
      c.tees AS course_tees, c.default_tee AS course_default_tee, c.slug AS course_slug,
      c.location AS course_location, c.photo AS course_photo, c.photo_credit AS course_photo_credit,
      c.sources AS course_sources, c.verification AS course_verification,
      c.verification_note AS course_verification_note
    FROM weeks w JOIN courses c ON c.id = w.course_id
    WHERE w.id = ?
  `).get(id);
  return w ? parseWeek(w) : null;
}

function parseWeek(w) {
  const course = {
    id: w.course_id,
    name: w.course_name,
    holes: parseJson(w.course_holes, []),
    tees: parseJson(w.course_tees, []),
    defaultTee: w.course_default_tee,
    slug: w.course_slug,
    location: w.course_location,
    photo: w.course_photo,
    photoCredit: parseJson(w.course_photo_credit, null),
    sources: parseJson(w.course_sources, []),
    verification: parseJson(w.course_verification, null),
    verificationNote: w.course_verification_note,
  };
  const week = {
    side: w.side,
    teeName: w.tee_name || course.defaultTee,
    holeOverrides: parseJson(w.hole_overrides, null),
  };
  const nine = playedHoles(course, week);
  const tee = findTee(course.tees, week.teeName);
  return {
    id: w.id,
    label: w.label,
    opensAt: w.opens_at,
    courseId: w.course_id,
    courseName: w.course_name,
    side: w.side,
    lockOverride: w.lock_override,
    isMasters: Boolean(w.is_masters),
    isExample: Boolean(w.is_example),
    createdAt: w.created_at,
    teeName: week.teeName,
    tee,
    teeYards: teeYardTotal(tee, w.side),
    holeOverrides: week.holeOverrides,
    nine,
    par: holeParTotal(nine),
    slug: course.slug,
    location: course.location,
    photo: course.photo,
    photoCredit: course.photoCredit,
    sources: course.sources,
    verification: course.verification,
    verificationNote: course.verificationNote,
  };
}

export function createWeek(db, { label, opensAt, courseId, side, isMasters = false, isExample = false, id, teeName, holeOverrides = null }) {
  const course = db.prepare("SELECT * FROM courses WHERE id = ?").get(courseId);
  if (!course) throw bad("Pick a course.");
  const holes = parseJson(course.holes, []);
  const s = side || (holes.length === 18 ? "front" : "nine");
  if ((s === "back" || s === "18") && holes.length < 18) throw bad("This course does not have 18 holes.");
  if (!label || !String(label).trim()) throw bad("Week label is required.");
  if (!opensAt) throw bad("Open date is required.");
  const parsed = parseCourse(course);
  const row = {
    id: id || newId(),
    label: String(label).trim(),
    opens_at: normalizeOpensAt(opensAt),
    course_id: courseId,
    side: s,
    lock_override: null,
    is_masters: isMasters ? 1 : 0,
    is_example: isExample ? 1 : 0,
    created_at: nowIso(),
    tee_name: teeName || parsed.defaultTee || null,
    hole_overrides: holeOverrides ? JSON.stringify(holeOverrides) : null,
  };
  db.prepare(`INSERT INTO weeks(id, label, opens_at, course_id, side, lock_override, is_masters, is_example, created_at, tee_name, hole_overrides)
    VALUES(@id, @label, @opens_at, @course_id, @side, @lock_override, @is_masters, @is_example, @created_at, @tee_name, @hole_overrides)`).run(row);
  return getWeek(db, row.id);
}

export function updateWeek(db, id, patch) {
  const w = db.prepare("SELECT * FROM weeks WHERE id = ?").get(id);
  if (!w) throw bad("Week not found.");
  const next = {
    id,
    label: patch.label != null ? String(patch.label).trim() : w.label,
    opens_at: patch.opensAt != null ? normalizeOpensAt(patch.opensAt) : w.opens_at,
    course_id: patch.courseId || w.course_id,
    side: patch.side || w.side,
    lock_override: patch.lockOverride === undefined ? w.lock_override : patch.lockOverride,
    is_masters: patch.isMasters === undefined ? w.is_masters : (patch.isMasters ? 1 : 0),
    tee_name: patch.teeName === undefined ? w.tee_name : patch.teeName,
    hole_overrides: patch.holeOverrides === undefined ? w.hole_overrides : (patch.holeOverrides == null ? null : JSON.stringify(patch.holeOverrides)),
  };
  db.prepare(`UPDATE weeks SET label=@label, opens_at=@opens_at, course_id=@course_id, side=@side, lock_override=@lock_override, is_masters=@is_masters, tee_name=@tee_name, hole_overrides=@hole_overrides WHERE id=@id`).run(next);
  return getWeek(db, id);
}

function normalizeOpensAt(value) {
  // Accept YYYY-MM-DD (treat as midnight Eastern) or a full ISO timestamp.
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return `${value}T00:00:00.000-05:00`;
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) throw bad("Open date is not valid.");
  return d.toISOString();
}

export function listScores(db) {
  return db.prepare("SELECT * FROM scores").all().map(parseScore);
}

function parseScore(s) {
  return {
    id: s.id,
    weekId: s.week_id,
    teamId: s.team_id,
    payload: JSON.parse(s.payload),
    submittedBy: s.submitted_by,
    submittedAt: s.submitted_at || null,
    updatedAt: s.updated_at,
  };
}

export function upsertScore(db, { weekId, teamId, payload, submittedBy }) {
  const existing = db.prepare("SELECT * FROM scores WHERE week_id = ? AND team_id = ?").get(weekId, teamId);
  const now = nowIso();
  const row = {
    id: existing?.id || newId(),
    week_id: weekId,
    team_id: teamId,
    payload: JSON.stringify(payload),
    submitted_by: submittedBy || null,
    submitted_at: existing?.submitted_at || now,
    updated_at: now,
  };
  db.prepare(`INSERT INTO scores(id, week_id, team_id, payload, submitted_by, submitted_at, updated_at)
    VALUES(@id, @week_id, @team_id, @payload, @submitted_by, @submitted_at, @updated_at)
    ON CONFLICT(week_id, team_id) DO UPDATE SET payload=excluded.payload, submitted_by=excluded.submitted_by, updated_at=excluded.updated_at`).run(row);
  return parseScore(db.prepare("SELECT * FROM scores WHERE id = ?").get(row.id));
}

export function deleteScore(db, weekId, teamId) {
  db.prepare("DELETE FROM scores WHERE week_id = ? AND team_id = ?").run(weekId, teamId);
}

function bad(message) {
  const e = new Error(message);
  e.status = 400;
  return e;
}

export { bad };

/** Build player handicap maps from history + settings. */
export function playerHandicaps(db, settings) {
  const users = db.prepare("SELECT * FROM users").all();
  const weeks = listWeeks(db);
  const scores = listScores(db);
  const map = {};
  for (const u of users) {
    const startingScores = u.starting_scores ? JSON.parse(u.starting_scores) : [];
    const seed = startingScores
      .map((r) => {
        if (!Number.isFinite(Number(r.score))) return null;
        const par = Number.isFinite(Number(r.par)) ? Number(r.par) : 36;
        return Number(r.score) - par;
      })
      .filter((d) => d != null);
    const league = [];
    for (const week of weeks) {
      const sc = scores.find((s) => s.weekId === week.id && s.teamId === u.team_id);
      if (!sc) continue;
      const entry = (sc.payload.players || []).find((p) => p.id === u.id);
      if (!entry || !Array.isArray(entry.holes)) continue;
      const diffs = cardDifferentials(week.nine, entry.holes);
      if (!diffs.length) continue;
      league.push(...diffs);
    }
    const derivedStarting = u.starting_handicap != null && Number.isFinite(Number(u.starting_handicap))
      ? Number(u.starting_handicap)
      : computeLeagueHandicap(seed, settings);
    const args = {
      override: u.handicap_override,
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
      override: u.handicap_override,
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
  const players = team.players;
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
    submittedAt: score?.submittedAt || null,
    updatedAt: score?.updatedAt || null,
    missed: !score || !scored.complete,
  };
}

export function publicState(db, now = new Date()) {
  const settings = getSettings(db);
  const hcps = playerHandicaps(db, settings);
  const teams = listTeams(db);
  const weeks = listWeeks(db);
  const scores = listScores(db);
  const courses = listCourses(db).map((c) => ({
    id: c.id,
    name: c.name,
    holeCount: c.holes.length,
    holes: c.holes,
    tees: c.tees,
    defaultTee: c.defaultTee,
    slug: c.slug,
    location: c.location,
    photo: c.photo,
    photoCredit: c.photoCredit,
    sources: c.sources,
    verification: c.verification,
    verificationNote: c.verificationNote,
    isExample: c.isExample,
  }));

  const weekViews = weeks.map((week) => {
    const status = weekEntryStatus(week, now, settings.entryDays ?? 14);
    const cards = teams.map((team) => {
      const score = scores.find((s) => s.weekId === week.id && s.teamId === team.id);
      return { ...scorecardFor(week, team, score, hcps), status };
    });
    return {
      ...week,
      status,
      scorecards: cards,
    };
  });

  const opened = weeks.filter((w) => new Date(w.opensAt) <= now);
  const weekAwards = {};
  for (const view of weekViews) {
    const awarded = awardWeekPoints(
      view.scorecards.map((c) => ({
        teamId: c.teamId,
        name: c.teamName,
        missed: c.missed,
        netToPar: c.result?.netToPar,
        grossToPar: c.result?.grossToPar,
      })),
      { double: Boolean(view.isMasters) },
    );
    weekAwards[view.id] = Object.fromEntries(awarded.map((a) => [a.teamId, a]));
    view.scorecards = view.scorecards.map((c) => ({
      ...c,
      points: weekAwards[view.id][c.teamId]?.points ?? 0,
      place: weekAwards[view.id][c.teamId]?.place ?? null,
      tied: Boolean(weekAwards[view.id][c.teamId]?.tied),
    }));
  }
  const standings = rankTeams(
    teams.map((team) => {
      const results = opened.map((week) => {
        const view = weekViews.find((x) => x.id === week.id);
        const card = view.scorecards.find((c) => c.teamId === team.id);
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
      const total = seasonTotal(results, opened.length, settings);
      return {
        teamId: team.id,
        name: team.name,
        players: team.players.map((p) => ({
          id: p.id,
          name: p.name,
          handicap: hcps[p.id]?.value ?? 0,
          playing: hcps[p.id]?.playing ?? 0,
        })),
        isExample: Boolean(team.is_example),
        joinCode: undefined,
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
    leagueName: settings.leagueName || "GBMO Winter Sim League",
    settings: {
      recentRounds: settings.recentRounds,
      bestCount: settings.bestCount,
      allowancePercent: settings.allowancePercent,
      minLeagueRounds: settings.minLeagueRounds,
      drops: settings.drops,
      dropStartWeek: settings.dropStartWeek,
      minWeeksCounted: settings.minWeeksCounted,
      entryDays: settings.entryDays,
      timezone: settings.timezone,
    },
    courses,
    weeks: weekViews.map(({ scorecards, ...w }) => ({
      ...w,
      field: scorecards.map((c) => ({
        teamId: c.teamId,
        teamName: c.teamName,
        players: c.players,
        result: c.result,
        missed: c.missed,
        points: c.points,
        place: c.place,
        tied: c.tied,
        submittedAt: c.submittedAt,
        updatedAt: c.updatedAt,
      })),
    })),
    teams: teams.map((t) => ({
      id: t.id,
      name: t.name,
      isExample: Boolean(t.is_example),
      players: t.players,
      seats: t.players.length,
    })),
    standings,
    handicaps: hcps,
    openedWeekCount: opened.length,
    serverTime: now.toISOString(),
  };
}

export function weekScorecard(db, weekId, teamId, now = new Date()) {
  const week = getWeek(db, weekId);
  const team = teamById(db, teamId);
  if (!week || !team) return null;
  const settings = getSettings(db);
  const hcps = playerHandicaps(db, settings);
  const score = listScores(db).find((s) => s.weekId === weekId && s.teamId === teamId);
  const status = weekEntryStatus(week, now, settings.entryDays ?? 14);
  return { ...scorecardFor(week, team, score, hcps), status, week, team };
}

export function removeExampleData(db) {
  const settings = getSettings(db);
  const shift = settings.demoShiftOpens;
  if (shift && typeof shift === "object") {
    const stmt = db.prepare("UPDATE weeks SET opens_at = ? WHERE id = ? AND is_example = 0");
    for (const [id, opens] of Object.entries(shift)) {
      if (id && opens) stmt.run(String(opens), id);
    }
    setSettings(db, { demoShiftOpens: null });
  }
  const exUsers = db.prepare("SELECT id, team_id FROM users WHERE is_example = 1").all();
  const exTeams = db.prepare("SELECT id FROM teams WHERE is_example = 1").all();
  const exWeeks = db.prepare("SELECT id FROM weeks WHERE is_example = 1").all();
  const exCourses = db.prepare("SELECT id FROM courses WHERE is_example = 1").all();
  for (const w of exWeeks) db.prepare("DELETE FROM scores WHERE week_id = ?").run(w.id);
  for (const t of exTeams) db.prepare("DELETE FROM scores WHERE team_id = ?").run(t.id);
  for (const u of exUsers) db.prepare("DELETE FROM users WHERE id = ?").run(u.id);
  for (const w of exWeeks) db.prepare("DELETE FROM weeks WHERE id = ?").run(w.id);
  for (const t of exTeams) db.prepare("DELETE FROM teams WHERE id = ?").run(t.id);
  for (const c of exCourses) {
    const used = db.prepare("SELECT id FROM weeks WHERE course_id = ?").get(c.id);
    if (!used) db.prepare("DELETE FROM courses WHERE id = ?").run(c.id);
  }
}

export function deleteTeam(db, id) {
  db.prepare("UPDATE users SET team_id = NULL WHERE team_id = ?").run(id);
  db.prepare("DELETE FROM scores WHERE team_id = ?").run(id);
  db.prepare("DELETE FROM teams WHERE id = ?").run(id);
}

export function resetJoinCode(db, teamId) {
  let code = joinCode();
  while (db.prepare("SELECT id FROM teams WHERE join_code = ?").get(code)) code = joinCode();
  db.prepare("UPDATE teams SET join_code = ? WHERE id = ?").run(code, teamId);
  return code;
}
