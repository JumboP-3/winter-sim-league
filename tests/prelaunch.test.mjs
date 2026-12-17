import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { buildPublicState } from "../docs/state.js";
import { friendlyAuthError } from "../docs/api.js";

const root = path.dirname(fileURLToPath(new URL(".", import.meta.url)));
const read = (p) => fs.readFileSync(path.join(root, p), "utf8");

describe("pre-launch fixes", () => {
  it("qualifies the join_code parameter in complete_signup so joining by code works", () => {
    const sql = read("supabase/migrations/20261217223000_prelaunch_security_and_join_fix.sql");
    assert.match(sql, /t\.join_code = wanted_code/);
    assert.doesNotMatch(sql, /teams\.join_code = upper\(trim\(join_code\)\)/);
    assert.match(read("supabase/schema.sql"), /t\.join_code = wanted_code/);
  });

  it("makes the public roster views read-only and stops players editing their own profile row", () => {
    const sql = read("supabase/migrations/20261217223000_prelaunch_security_and_join_fix.sql");
    assert.match(sql, /revoke all on public\.public_profiles, public\.public_teams from anon, authenticated;/);
    assert.match(sql, /revoke insert, update, delete, truncate on public\.profiles from anon, authenticated;/);
  });

  it("maps raw signup errors to plain messages", () => {
    assert.match(friendlyAuthError({ code: "user_already_exists", message: "User already registered" }), /already taken/);
    assert.match(friendlyAuthError({ code: "weak_password", message: "Password should be at least 6 characters." }), /at least 8/);
    assert.match(friendlyAuthError({ message: 'new row for relation "profiles" violates check constraint "profiles_username_format"' }), /3 to 24/);
    assert.match(friendlyAuthError({ status: 429, message: "Request rate limit reached" }), /Wait a few minutes/);
  });

  it("validates usernames on the signup form before calling the server", () => {
    const app = read("docs/app.js");
    assert.match(app, /function usernameSignupProblem/);
    assert.match(app, /Password must be at least 8 characters\./);
  });

  it("wraps long credit links on phones", () => {
    assert.match(read("docs/styles.css"), /\.credits-list a \{[^}]*overflow-wrap: anywhere/);
  });

  it("builds a pre-season state with no teams and no scores without NaN", () => {
    const courses = [{ id: "c1", name: "St Andrews Old Course", holes: Array.from({ length: 18 }, (_, i) => ({ hole: i + 1, par: 4, si: i + 1 })) }];
    const weeks = Array.from({ length: 14 }, (_, i) => ({
      id: `w${i + 1}`,
      label: i === 13 ? "The Masters" : `Week ${i + 1}`,
      opensAt: new Date(Date.UTC(2027, 0, 4 + i * 7, 5)).toISOString(),
      courseId: "c1",
      side: i === 13 ? "18" : "front",
      isMasters: i === 13,
    }));
    const state = buildPublicState({
      settings: {},
      teams: [],
      players: [],
      courses,
      weeks,
      scores: [],
      now: new Date("2026-12-18T15:00:00Z"),
    });
    assert.equal(state.teams.length, 0);
    assert.equal(state.standings.length, 0);
    assert.equal(state.openedWeekCount, 0);
    assert.equal(state.weeks.length, 14);
    assert.ok(state.weeks.every((w) => w.status.reason === "not-open"));
    assert.ok(state.weeks.every((w) => w.field.length === 0));
    assert.doesNotMatch(JSON.stringify(state), /NaN/);
  });
});
