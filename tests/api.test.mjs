import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { DatabaseSync } from "node:sqlite";

const root = path.dirname(fileURLToPath(new URL(".", import.meta.url)));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "wsl-"));
const port = 18087;
const base = `http://127.0.0.1:${port}`;
let child;
const jar = { cookie: "" };

async function req(method, urlPath, body, { auth = true } = {}) {
  const headers = { "Content-Type": "application/json" };
  if (auth && jar.cookie) headers.cookie = jar.cookie;
  const res = await fetch(base + urlPath, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });
  const set = res.headers.getSetCookie?.() || (res.headers.get("set-cookie") ? [res.headers.get("set-cookie")] : []);
  for (const c of set) {
    const m = c.match(/^wsl_session=[^;]+/);
    if (m) jar.cookie = m[0];
  }
  const text = await res.text();
  let data;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: res.status, data };
}

before(async () => {
  child = spawn(process.execPath, ["server.mjs"], {
    cwd: root,
    env: {
      ...process.env,
      PORT: String(port),
      HOST: "127.0.0.1",
      DATA_DIR: path.join(tmp, "data"),
      SECRETS_DIR: path.join(tmp, "secrets"),
      DB_PATH: path.join(tmp, "data", "league.db"),
    },
    stdio: ["ignore", "pipe", "pipe"],
  });
  let buf = "";
  child.stdout.on("data", (d) => { buf += d.toString(); });
  child.stderr.on("data", (d) => { buf += d.toString(); });
  const start = Date.now();
  while (Date.now() - start < 8000) {
    try {
      const r = await fetch(base + "/api/health");
      if (r.ok) return;
    } catch {}
    if (child.exitCode != null) throw new Error("Server exited: " + buf);
    await delay(100);
  }
  throw new Error("Server did not start: " + buf);
});

after(() => {
  if (child && child.exitCode == null) child.kill("SIGTERM");
  fs.rmSync(tmp, { recursive: true, force: true });
});

describe("local API", () => {
  it("serves public standings with example data", async () => {
    const { status, data } = await req("GET", "/api/state", null, { auth: false });
    assert.equal(status, 200);
    assert.ok(data.standings.length >= 3);
    assert.ok(data.standings.every((t) => "netToPar" in t && "grossToPar" in t));
    assert.ok(data.weeks.length >= 1);
    const html = await fetch(base + "/");
    assert.equal(html.status, 200);
    const body = await html.text();
    assert.match(body, /Winter Sim/);
  });

  it("lets a player sign up, create a team, and refuses scores when locked", async () => {
    const signup = await req("POST", "/api/signup", {
      name: "Test Player",
      username: "testplayer",
      password: "password123",
      teamName: "Test Birds",
      startingHandicap: 6,
    }, { auth: false });
    assert.equal(signup.status, 201, signup.data?.error);
    assert.equal(signup.data.user.team.name, "Test Birds");
    assert.ok(signup.data.user.team.joinCode);
    assert.equal(signup.data.user.startingHandicap, 6);
    assert.equal(signup.data.user.handicap.raw, 6);
    assert.equal(signup.data.user.handicap.value, 4.8);
    assert.equal(signup.data.user.handicap.playing, 5);

    const partner = await req("POST", "/api/signup", {
      name: "Partner Bird",
      username: "partnerbird",
      password: "password123",
      joinCode: signup.data.user.team.joinCode,
    }, { auth: false });
    assert.equal(partner.status, 201, partner.data?.error);

    // Sign back in as first player (partner signup overwrote cookie).
    const login = await req("POST", "/api/login", {
      username: "testplayer",
      password: "password123",
    }, { auth: false });
    assert.equal(login.status, 200);

    const state = (await req("GET", "/api/state")).data;
    const upcoming = state.weeks.find((w) => w.status?.reason === "not-open");
    if (upcoming) {
      const denied = await req("POST", `/api/weeks/${upcoming.id}/scores`, {
        players: [],
      });
      assert.equal(denied.status, 403);
    }
  });

  it("signs in the commissioner and allows admin settings", async () => {
    const file = fs.readFileSync(path.join(tmp, "secrets", "commissioner-login.txt"), "utf8");
    const username = file.match(/^username:\s*(.+)$/m)[1].trim();
    const password = file.match(/^password:\s*(.+)$/m)[1].trim();
    const login = await req("POST", "/api/login", { username, password }, { auth: false });
    assert.equal(login.status, 200, login.data?.error);
    assert.equal(login.data.user.role, "commissioner");
    const admin = await req("GET", "/api/admin/state");
    assert.equal(admin.status, 200);
    assert.ok(admin.data.players.length >= 1);
    const saved = await req("PUT", "/api/admin/settings", { leagueName: "Office Winter Sim" });
    assert.equal(saved.status, 200);
    const state = (await req("GET", "/api/state", null, { auth: false })).data;
    assert.equal(state.leagueName, "Office Winter Sim");
  });

  it("posts a best-ball card on an open week and updates standings", async () => {
    const login = await req("POST", "/api/login", {
      username: "emery",
      password: "example-only",
    }, { auth: false });
    assert.equal(login.status, 200, login.data?.error);
    const teamId = login.data.user.teamId;
    const players = login.data.user.team.players;
    const state = (await req("GET", "/api/state")).data;
    const open = state.weeks.find((w) => w.status?.open);
    assert.ok(open, "expected an open example week");
    const holes = open.nine.map((h) => h.par + 1);
    const saved = await req("POST", `/api/weeks/${open.id}/scores`, {
      players: players.map((p) => ({ id: p.id, holes })),
    });
    assert.equal(saved.status, 200, saved.data?.error);
    assert.equal(saved.data.card.result.complete, true);
    const after = (await req("GET", "/api/state", null, { auth: false })).data;
    const row = after.standings.find((t) => t.teamId === teamId);
    assert.ok(row);
    assert.equal(row.weekly.find((w) => w.weekId === open.id).missed, false);
    assert.ok(Number.isFinite(row.netToPar));
    const firstAt = saved.data.score.submittedAt;
    assert.ok(firstAt);
    const holes2 = open.nine.map((h) => h.par);
    const again = await req("POST", `/api/weeks/${open.id}/scores`, {
      players: players.map((p) => ({ id: p.id, holes: holes2 })),
    });
    assert.equal(again.status, 200, again.data?.error);
    assert.equal(again.data.score.submittedAt, firstAt);
  });

  it("locks a scorecard 24 hours after the first submission", async () => {
    const login = await req("POST", "/api/login", {
      username: "emery",
      password: "example-only",
    }, { auth: false });
    assert.equal(login.status, 200, login.data?.error);
    const teamId = login.data.user.teamId;
    const players = login.data.user.team.players;
    const state = (await req("GET", "/api/state")).data;
    const open = state.weeks.find((w) => w.status?.open);
    assert.ok(open);
    const card = open.field.find((c) => c.teamId === teamId);
    assert.ok(card?.submittedAt);
    const db = new DatabaseSync(path.join(tmp, "data", "league.db"));
    const ago = new Date(Date.now() - 25 * 60 * 60 * 1000).toISOString();
    db.prepare("UPDATE scores SET submitted_at = ? WHERE week_id = ? AND team_id = ?").run(ago, open.id, teamId);
    db.close();
    const denied = await req("POST", `/api/weeks/${open.id}/scores`, {
      players: players.map((p) => ({ id: p.id, holes: open.nine.map((h) => h.par) })),
    });
    assert.equal(denied.status, 403, denied.data?.error);
    assert.match(String(denied.data?.error || ""), /24 hours/i);
  });

  it("rejects a bad login without leaking whether the username exists", async () => {
    jar.cookie = "";
    const res = await req("POST", "/api/login", {
      username: "nobody",
      password: "nope-nope-nope",
    }, { auth: false });
    assert.equal(res.status, 401);
    assert.match(res.data.error, /incorrect/i);
  });

  it("lets a flagged player set a new password on the next sign-in", async () => {
    const file = fs.readFileSync(path.join(tmp, "secrets", "commissioner-login.txt"), "utf8");
    const adminUser = file.match(/^username:\s*(.+)$/m)[1].trim();
    const adminPass = file.match(/^password:\s*(.+)$/m)[1].trim();
    const admin = await req("POST", "/api/login", { username: adminUser, password: adminPass }, { auth: false });
    assert.equal(admin.status, 200, admin.data?.error);
    const players = (await req("GET", "/api/admin/state")).data.players;
    const casey = players.find((p) => p.username === "casey");
    assert.ok(casey);
    const flagged = await req("POST", `/api/admin/players/${casey.id}/reset-password`, {});
    assert.equal(flagged.status, 200, flagged.data?.error);
    jar.cookie = "";
    const pending = await req("GET", "/api/reset-pending?username=casey", null, { auth: false });
    assert.equal(pending.data.mustReset, true);
    const login = await req("POST", "/api/login", { username: "casey", password: "example-only" }, { auth: false });
    assert.equal(login.status, 200);
    assert.equal(login.data.mustReset, true);
    const reset = await req("POST", "/api/password-reset", { username: "casey", password: "newpass123" }, { auth: false });
    assert.equal(reset.status, 200, reset.data?.error);
    assert.equal(reset.data.user.username, "casey");
    jar.cookie = "";
    const again = await req("POST", "/api/login", { username: "casey", password: "newpass123" }, { auth: false });
    assert.equal(again.status, 200, again.data?.error);
    assert.equal(again.data.user.username, "casey");
    assert.ok(!again.data.mustReset);
  });
});
