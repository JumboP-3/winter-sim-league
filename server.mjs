import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { openDb, getSettings, setSettings, publicState, listTeams, listCourses, listWeeks, getWeek, createCourse, updateCourse, createWeek, updateWeek, createTeam, createUser, updateUser, setUserTeam, getUserByEmail, getUserByUsername, getUserById, upsertScore, deleteScore, weekScorecard, playerHandicaps, removeExampleData, deleteTeam, resetJoinCode, teamById, bad } from "./src/db.mjs";
import { hashSecret, verifySecret, signSession, readSession, parseCookies, normalizeEmail, rateLimitLogin, newId, normalizeUsername, isUsername } from "./src/auth.mjs";
import { weekEntryStatus, SCORE_EDIT_HOURS} from "./src/scoring.mjs";
import { ensureCommissioner, seedExampleData, seedSeason } from "./src/seed.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = __dirname;
const DOCS = path.join(ROOT, "docs");
const DATA_DIR = process.env.DATA_DIR || path.join(ROOT, "data");
const SECRETS_DIR = process.env.SECRETS_DIR || path.join(ROOT, "secrets");
const DB_PATH = process.env.DB_PATH || path.join(DATA_DIR, "league.db");
const PORT = Number(process.env.PORT || 8787);
const HOST = process.env.HOST || "127.0.0.1";
const SESSION_DAYS = 30;
const COOKIE = "wsl_session";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".webp": "image/webp",
  ".ico": "image/x-icon",
  ".txt": "text/plain; charset=utf-8",
  ".woff2": "font/woff2",
};

function loadSessionSecret() {
  fs.mkdirSync(SECRETS_DIR, { recursive: true });
  const file = path.join(SECRETS_DIR, "session-secret.txt");
  if (fs.existsSync(file)) return fs.readFileSync(file, "utf8").trim();
  const secret = newId() + newId() + newId();
  fs.writeFileSync(file, secret + "\n", { mode: 0o600 });
  return secret;
}

const SESSION_SECRET = process.env.SESSION_SECRET || loadSessionSecret();
const db = openDb(DB_PATH);

await ensureCommissioner(db, SECRETS_DIR);
await seedExampleData(db);
await seedSeason(db);

function send(res, status, body, headers = {}) {
  const payload = typeof body === "string" || Buffer.isBuffer(body) ? body : JSON.stringify(body);
  const isJson = typeof body === "object" && !Buffer.isBuffer(body);
  res.writeHead(status, {
    "Content-Type": isJson ? "application/json; charset=utf-8" : (headers["Content-Type"] || "text/plain; charset=utf-8"),
    "Cache-Control": "no-store",
    ...headers,
  });
  res.end(payload);
}

function jsonError(res, status, message) {
  send(res, status, { error: message });
}

function readBody(req, limit = 1_000_000) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let n = 0;
    req.on("data", (c) => {
      n += c.length;
      if (n > limit) {
        reject(Object.assign(new Error("Request too large."), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      const raw = Buffer.concat(chunks).toString("utf8");
      if (!raw) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(Object.assign(new Error("Invalid JSON."), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function cookieHeader(token, req) {
  const secure = req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
  const parts = [
    `${COOKIE}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${SESSION_DAYS * 24 * 60 * 60}`,
  ];
  if (secure) parts.push("Secure");
  return parts.join("; ");
}

function clearCookie(req) {
  const secure = req.headers["x-forwarded-proto"] === "https" || Boolean(req.socket?.encrypted);
  return `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${secure ? "; Secure" : ""}`;
}

function currentUser(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  const session = readSession(token, SESSION_SECRET);
  if (!session?.uid) return null;
  const user = getUserById(db, session.uid);
  return user || null;
}

function requireUser(req, res) {
  const user = currentUser(req);
  if (!user) {
    jsonError(res, 401, "Sign in to continue.");
    return null;
  }
  return user;
}

function requireCommissioner(req, res) {
  const user = requireUser(req, res);
  if (!user) return null;
  if (user.role !== "commissioner") {
    jsonError(res, 403, "Commissioner access required.");
    return null;
  }
  return user;
}

function issueSession(res, req, user) {
  const token = signSession(
    { uid: user.id, role: user.role, exp: Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000 },
    SESSION_SECRET,
  );
  return cookieHeader(token, req);
}

function mePayload(user) {
  const settings = getSettings(db);
  const hcps = playerHandicaps(db, settings);
  const team = user.team_id ? teamById(db, user.team_id) : null;
  return {
    id: user.id,
    email: user.email,
    username: user.username,
    name: user.name,
    role: user.role,
    mustReset: Boolean(user.must_reset),
    teamId: user.team_id,
    team: team ? { id: team.id, name: team.name, joinCode: team.join_code, players: team.players } : null,
    startingHandicap: user.starting_handicap,
    startingScores: user.starting_scores ? JSON.parse(user.starting_scores) : [],
    handicapOverride: user.handicap_override,
    handicap: hcps[user.id] || null,
  };
}

function parseStartingScores(input) {
  if (!input) return [];
  if (!Array.isArray(input)) throw bad("Recent scores must be a list.");
  return input
    .map((r) => ({ score: Number(r.score), par: Number(r.par ?? 36) }))
    .filter((r) => Number.isFinite(r.score) && Number.isFinite(r.par));
}

async function handleApi(req, res, url) {
  const method = req.method || "GET";
  const route = url.pathname.replace(/\/+$/, "") || "/";
  const now = new Date();

  if (route === "/api/health" && method === "GET") {
    return send(res, 200, { ok: true });
  }

  if (route === "/api/state" && method === "GET") {
    return send(res, 200, publicState(db, now));
  }

  if (route === "/api/signup" && method === "POST") {
    const body = await readBody(req);
    const username = normalizeUsername(body.username);
    const name = String(body.name || "").trim();
    const password = String(body.password || "");
    if (!isUsername(body.username)) throw bad("Choose a username of 3–24 characters, starting with a letter. Letters, numbers, hyphens, and underscores only.");
    if (name.length < 2) throw bad("Enter your name.");
    if (password.length < 8) throw bad("Password must be at least 8 characters.");
    if (getUserByUsername(db, username)) throw bad("That username is already taken. Sign in or pick another.");
    let team = null;
    if (body.joinCode) {
      const code = String(body.joinCode).trim().toUpperCase();
      const row = db.prepare("SELECT * FROM teams WHERE join_code = ?").get(code);
      if (!row) throw bad("That team join code was not found.");
      const members = db.prepare("SELECT id FROM users WHERE team_id = ?").all(row.id);
      if (members.length >= 2) throw bad("That team already has two players.");
      team = row;
    } else if (body.teamName) {
      team = createTeam(db, { name: body.teamName });
    }
    const starting = body.startingHandicap === "" || body.startingHandicap == null
      ? null
      : Number(body.startingHandicap);
    if (starting != null && !Number.isFinite(starting)) throw bad("Starting handicap must be a number.");
    const user = createUser(db, {
      username,
      email: null,
      password_hash: await hashSecret(password),
      name,
      role: "player",
      team_id: team?.id || null,
      starting_handicap: starting,
      starting_scores: parseStartingScores(body.startingScores),
    });
    if (team) setUserTeam(db, user.id, team.id);
    return send(res, 201, { user: mePayload(getUserById(db, user.id)), team: team ? teamById(db, team.id) : null }, {
      "Set-Cookie": issueSession(res, req, user),
    });
  }

  if (route === "/api/login" && method === "POST") {
    const body = await readBody(req);
    const username = normalizeUsername(body.username);
    const key = `${username}|${req.socket.remoteAddress || ""}`;
    if (!rateLimitLogin(key)) throw Object.assign(new Error("Too many sign-in attempts. Try again in a few minutes."), { status: 429 });
    const user = getUserByUsername(db, username);
    if (user && user.must_reset) {
      return send(res, 200, { mustReset: true, username: user.username });
    }
    const ok = user && await verifySecret(String(body.password || ""), user.password_hash);
    if (!ok) throw Object.assign(new Error("Username or password is incorrect."), { status: 401 });
    return send(res, 200, { user: mePayload(user) }, { "Set-Cookie": issueSession(res, req, user) });
  }

  if (route === "/api/reset-pending" && method === "GET") {
    const username = normalizeUsername(url.searchParams.get("username") || "");
    const user = username ? getUserByUsername(db, username) : null;
    return send(res, 200, { mustReset: Boolean(user && user.must_reset) });
  }

  if (route === "/api/password-reset" && method === "POST") {
    const body = await readBody(req);
    const username = normalizeUsername(body.username);
    const password = String(body.password || "");
    const key = `reset|${username}|${req.socket.remoteAddress || ""}`;
    if (!rateLimitLogin(key, 8)) throw Object.assign(new Error("Too many reset attempts. Try again in a few minutes."), { status: 429 });
    const user = getUserByUsername(db, username);
    if (!user || !user.must_reset) throw Object.assign(new Error("No password reset is pending for that username."), { status: 400 });
    if (password.length < 8) throw bad("Password must be at least 8 characters.");
    updateUser(db, user.id, { ...user, password_hash: await hashSecret(password), must_reset: 0 });
    const fresh = getUserById(db, user.id);
    return send(res, 200, { user: mePayload(fresh) }, { "Set-Cookie": issueSession(res, req, fresh) });
  }

  if (route === "/api/logout" && method === "POST") {
    return send(res, 200, { ok: true }, { "Set-Cookie": clearCookie(req) });
  }

  if (route === "/api/me" && method === "GET") {
    const user = requireUser(req, res);
    if (!user) return;
    return send(res, 200, { user: mePayload(user) });
  }

  if (route === "/api/teams" && method === "POST") {
    const user = requireUser(req, res);
    if (!user) return;
    if (user.team_id) throw bad("You are already on a team. Ask the commissioner to move you.");
    const body = await readBody(req);
    const team = createTeam(db, { name: body.name });
    setUserTeam(db, user.id, team.id);
    return send(res, 201, { team: teamById(db, team.id), user: mePayload(getUserById(db, user.id)) });
  }

  if (route === "/api/teams/join" && method === "POST") {
    const user = requireUser(req, res);
    if (!user) return;
    if (user.team_id) throw bad("You are already on a team. Ask the commissioner to move you.");
    const body = await readBody(req);
    const code = String(body.code || "").trim().toUpperCase();
    const row = db.prepare("SELECT * FROM teams WHERE join_code = ?").get(code);
    if (!row) throw bad("That team join code was not found.");
    setUserTeam(db, user.id, row.id);
    return send(res, 200, { team: teamById(db, row.id), user: mePayload(getUserById(db, user.id)) });
  }

  const scoreMatch = route.match(/^\/api\/weeks\/([^/]+)\/scores$/);
  if (scoreMatch && method === "POST") {
    const user = requireUser(req, res);
    if (!user) return;
    const weekId = scoreMatch[1];
    const week = getWeek(db, weekId);
    if (!week) throw Object.assign(new Error("Week not found."), { status: 404 });
    const settings = getSettings(db);
    const status = weekEntryStatus(week, now, settings.entryDays ?? 14);
    const body = await readBody(req);
    const teamId = user.role === "commissioner" && body.teamId ? body.teamId : user.team_id;
    if (!teamId) throw bad("Join a team before entering scores.");
    if (user.role !== "commissioner" && !status.open) {
      throw Object.assign(new Error("This week is locked. The commissioner can still enter or edit scores."), { status: 403 });
    }
    if (user.role !== "commissioner" && user.team_id !== teamId) {
      throw Object.assign(new Error("You can only enter scores for your own team."), { status: 403 });
    }
    if (user.role !== "commissioner") {
      const existing = db.prepare("SELECT submitted_at FROM scores WHERE week_id = ? AND team_id = ?").get(weekId, teamId);
      if (existing?.submitted_at) {
        const until = new Date(existing.submitted_at).getTime() + SCORE_EDIT_HOURS * 60 * 60 * 1000;
        if (now.getTime() >= until) {
          throw Object.assign(new Error("This scorecard is locked. You can only edit it for 24 hours after you first submit it. The commissioner can still make a change."), { status: 403 });
        }
      }
    }
    const team = teamById(db, teamId);
    if (!team) throw bad("Team not found.");
    const payload = { players: [] };
    for (const p of team.players) {
      const src = (body.players || []).find((x) => x.id === p.id) || {};
      const holes = week.nine.map((_, i) => {
        const v = src.holes?.[i];
        if (v == null || v === "") return null;
        const n = Number(v);
        if (!Number.isFinite(n) || n < 1 || n > 15) throw bad(`Enter a valid stroke count for ${p.name}, hole ${i + 1}.`);
        return n;
      });
      payload.players.push({ id: p.id, name: p.name, holes });
    }
    const saved = upsertScore(db, { weekId, teamId, payload, submittedBy: user.id });
    return send(res, 200, { score: saved, card: weekScorecard(db, weekId, teamId, now) });
  }

  // ---- Admin ----
  if (route === "/api/admin/state" && method === "GET") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const settings = getSettings(db);
    const teams = listTeams(db).map((t) => ({ ...t, joinCode: t.join_code }));
    const players = db.prepare("SELECT id, email, username, name, role, team_id, starting_handicap, starting_scores, handicap_override, must_reset, is_example, created_at FROM users ORDER BY name").all()
      .map((u) => ({
        id: u.id,
        email: u.email,
        username: u.username,
        mustReset: Boolean(u.must_reset),
        name: u.name,
        role: u.role,
        teamId: u.team_id,
        startingHandicap: u.starting_handicap,
        startingScores: u.starting_scores ? JSON.parse(u.starting_scores) : [],
        handicapOverride: u.handicap_override,
        isExample: Boolean(u.is_example),
        handicap: playerHandicaps(db, settings)[u.id],
      }));
    return send(res, 200, {
      settings,
      teams,
      players,
      courses: listCourses(db),
      weeks: listWeeks(db),
    });
  }

  if (route === "/api/admin/settings" && method === "PUT") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    const patch = {};
    for (const key of ["leagueName", "recentRounds", "bestCount", "allowancePercent", "minLeagueRounds", "drops", "dropStartWeek", "minWeeksCounted", "entryDays", "timezone"]) {
      if (body[key] !== undefined) patch[key] = body[key];
    }
    return send(res, 200, { settings: setSettings(db, patch) });
  }

  if (route === "/api/admin/courses" && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    return send(res, 201, { course: createCourse(db, body) });
  }

  const coursePut = route.match(/^\/api\/admin\/courses\/([^/]+)$/);
  if (coursePut && method === "PUT") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    return send(res, 200, { course: updateCourse(db, coursePut[1], body) });
  }

  if (route === "/api/admin/weeks" && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    return send(res, 201, { week: createWeek(db, body) });
  }

  const weekPut = route.match(/^\/api\/admin\/weeks\/([^/]+)$/);
  if (weekPut && method === "PUT") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    return send(res, 200, { week: updateWeek(db, weekPut[1], body) });
  }

  if (route === "/api/admin/teams" && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    const team = createTeam(db, { name: body.name });
    return send(res, 201, { team: teamById(db, team.id) });
  }

  const teamDel = route.match(/^\/api\/admin\/teams\/([^/]+)$/);
  if (teamDel && method === "DELETE") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    deleteTeam(db, teamDel[1]);
    return send(res, 200, { ok: true });
  }

  const teamReset = route.match(/^\/api\/admin\/teams\/([^/]+)\/reset-code$/);
  if (teamReset && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const code = resetJoinCode(db, teamReset[1]);
    return send(res, 200, { joinCode: code, team: teamById(db, teamReset[1]) });
  }

  const playerPut = route.match(/^\/api\/admin\/players\/([^/]+)$/);
  if (playerPut && method === "PUT") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const body = await readBody(req);
    const id = playerPut[1];
    const current = getUserById(db, id);
    if (!current) throw Object.assign(new Error("Player not found."), { status: 404 });
    const patch = { ...current };
    if (body.name != null) patch.name = String(body.name).trim();
    if (body.email != null) patch.email = normalizeEmail(body.email);
    if (body.username != null) {
      if (!isUsername(body.username)) throw bad("Invalid username.");
      patch.username = normalizeUsername(body.username);
    }
    if (body.role != null) patch.role = body.role === "commissioner" ? "commissioner" : "player";
    if (body.startingHandicap !== undefined) patch.starting_handicap = body.startingHandicap === "" || body.startingHandicap == null ? null : Number(body.startingHandicap);
    if (body.handicapOverride !== undefined) patch.handicap_override = body.handicapOverride === "" || body.handicapOverride == null ? null : Number(body.handicapOverride);
    if (body.startingScores !== undefined) patch.starting_scores = parseStartingScores(body.startingScores);
    updateUser(db, id, patch);
    if (body.teamId !== undefined) setUserTeam(db, id, body.teamId || null);
    return send(res, 200, { player: mePayload(getUserById(db, id)) });
  }

  const playerReset = route.match(/^\/api\/admin\/players\/([^/]+)\/reset-password$/);
  if (playerReset && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    const current = getUserById(db, playerReset[1]);
    if (!current) throw Object.assign(new Error("Player not found."), { status: 404 });
    updateUser(db, current.id, { ...current, must_reset: 1 });
    return send(res, 200, { ok: true, mustReset: true });
  }

  const adminScore = route.match(/^\/api\/admin\/weeks\/([^/]+)\/scores\/([^/]+)$/);
  if (adminScore && method === "DELETE") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    deleteScore(db, adminScore[1], adminScore[2]);
    return send(res, 200, { ok: true });
  }

  if (route === "/api/admin/example-data/remove" && method === "POST") {
    const user = requireCommissioner(req, res);
    if (!user) return;
    removeExampleData(db);
    return send(res, 200, { ok: true });
  }

  jsonError(res, 404, "Not found.");
}

function safePath(urlPath) {
  let p = decodeURIComponent(urlPath.split("?")[0]);
  if (p === "/") p = "/index.html";
  const resolved = path.resolve(DOCS, "." + p);
  if (!resolved.startsWith(DOCS)) return null;
  return resolved;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
    if (url.pathname.startsWith("/api/")) {
      await handleApi(req, res, url);
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") {
      jsonError(res, 405, "Method not allowed.");
      return;
    }
    const file = safePath(url.pathname);
    if (!file || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      // SPA fallback
      const index = path.join(DOCS, "index.html");
      const html = fs.readFileSync(index);
      send(res, 200, html, { "Content-Type": "text/html; charset=utf-8" });
      return;
    }
    const ext = path.extname(file).toLowerCase();
    const data = fs.readFileSync(file);
    send(res, 200, data, { "Content-Type": MIME[ext] || "application/octet-stream" });
  } catch (err) {
    const status = err.status || (String(err.message || "").includes("UNIQUE") ? 400 : 500);
    if (status >= 500) console.error(err);
    if (!res.headersSent) jsonError(res, status, status >= 500 ? "Something went wrong." : err.message);
  }
});

export { server, db, DB_PATH, PORT, HOST, COOKIE };

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  server.listen(PORT, HOST, () => {
    console.log(`Winter Sim League running at http://localhost:${PORT}`);
    console.log("Commissioner login file: secrets/commissioner-login.txt");
  });
}
