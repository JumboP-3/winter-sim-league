import { buildPublicState, buildPlayerHandicaps } from "./state.js?v=714b404-20261217T222533Z";

export function usernameEmail(username) {
  return `${String(username || "").trim().toLowerCase()}@users.invalid`;
}

/** Turn raw Supabase Auth / database signup errors into plain messages. */
export function friendlyAuthError(error) {
  const msg = String(error?.message || error || "");
  const code = String(error?.code || error?.error_code || "");
  if (code === "user_already_exists" || /already registered|already exists/i.test(msg)) {
    return "That username is already taken. Sign in, or pick another username.";
  }
  if (code === "weak_password" || /password should be/i.test(msg)) {
    return "Password must be at least 8 characters.";
  }
  if (/profiles_username_format/i.test(msg)) {
    return "Choose a username of 3 to 24 characters, starting with a letter. Letters, numbers, hyphens, and underscores only.";
  }
  if (error?.status === 429 || code === "over_request_rate_limit" || /rate limit/i.test(msg)) {
    return "Too many sign-ups from this network right now. Wait a few minutes and try again.";
  }
  if (/database error saving new user/i.test(msg)) {
    return "Could not create that account. Check the username and try again.";
  }
  return msg || "Sign-up failed.";
}

export function isConfigured(config) {
  return Boolean((config.supabaseUrl && config.supabaseAnonKey) || config.apiUrl || locationIsLocalApi());
}

export function usesSupabase(config) {
  return Boolean(config.supabaseUrl && config.supabaseAnonKey);
}

function locationIsLocalApi() {
  const host = location.hostname;
  return host === "localhost" || host === "127.0.0.1";
}

async function rest(base, method, path, body) {
  const res = await fetch(`${base}${path}`, {
    method,
    credentials: "include",
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await res.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = { error: text }; }
  if (!res.ok) throw new Error(data?.error || res.statusText || "Request failed");
  return data;
}

function restApi(base) {
  const api = (method, path, body) => rest(base, method, path, body);
  return {
    kind: "rest",
    getState: () => api("GET", "/api/state"),
    me: async () => {
      try { return await api("GET", "/api/me"); }
      catch (e) { if (/sign in/i.test(e.message)) return { user: null }; throw e; }
    },
    signup: (body) => api("POST", "/api/signup", body),
    login: (body) => api("POST", "/api/login", body),
    resetPending: (username) => api("GET", `/api/reset-pending?username=${encodeURIComponent(username)}`),
    completePasswordReset: (body) => api("POST", "/api/password-reset", body),
    logout: () => api("POST", "/api/logout"),
    createTeam: (name) => api("POST", "/api/teams", { name }),
    joinTeam: (code) => api("POST", "/api/teams/join", { code }),
    saveScores: (weekId, body) => api("POST", `/api/weeks/${weekId}/scores`, body),
    adminState: () => api("GET", "/api/admin/state"),
    saveSettings: (body) => api("PUT", "/api/admin/settings", body),
    createCourse: (body) => api("POST", "/api/admin/courses", body),
    updateCourse: (id, body) => api("PUT", `/api/admin/courses/${id}`, body),
    createWeek: (body) => api("POST", "/api/admin/weeks", body),
    updateWeek: (id, body) => api("PUT", `/api/admin/weeks/${id}`, body),
    createTeamAdmin: (name) => api("POST", "/api/admin/teams", { name }),
    deleteTeam: (id) => api("DELETE", `/api/admin/teams/${id}`),
    resetJoinCode: (id) => api("POST", `/api/admin/teams/${id}/reset-code`),
    updatePlayer: (id, body) => api("PUT", `/api/admin/players/${id}`, body),
    resetPassword: (id) => api("POST", `/api/admin/players/${id}/reset-password`, {}),
    deleteScore: (weekId, teamId) => api("DELETE", `/api/admin/weeks/${weekId}/scores/${teamId}`),
    removeExampleData: () => api("POST", "/api/admin/example-data/remove"),
  };
}

function settingsFromRows(rows) {
  const s = {};
  for (const r of rows || []) s[r.key] = r.value;
  return s;
}

function supabaseApi(config) {
  const sb = window.supabase.createClient(config.supabaseUrl, config.supabaseAnonKey, {
    auth: { persistSession: true, autoRefreshToken: true },
  });

  async function loadState() {
    const [settingsRes, teamsRes, profilesRes, coursesRes, weeksRes, scoresRes] = await Promise.all([
      sb.from("settings").select("*"),
      sb.from("public_teams").select("*"),
      sb.from("public_profiles").select("*"),
      sb.from("courses").select("*"),
      sb.from("weeks").select("*"),
      sb.from("scores").select("*"),
    ]);
    for (const r of [settingsRes, teamsRes, profilesRes, coursesRes, weeksRes, scoresRes]) {
      if (r.error) throw new Error(r.error.message);
    }
    return buildPublicState({
      settings: settingsFromRows(settingsRes.data),
      teams: (teamsRes.data || []).map((t) => ({ id: t.id, name: t.name, isExample: t.is_example })),
      players: (profilesRes.data || []).map(mapProfile),
      courses: (coursesRes.data || []).map(mapCourse),
      weeks: (weeksRes.data || []).map((w) => ({
        id: w.id,
        label: w.label,
        opensAt: w.opens_at,
        courseId: w.course_id,
        side: w.side,
        lockOverride: w.lock_override,
        isMasters: Boolean(w.is_masters ?? w.isMasters),
        isExample: w.is_example,
        teeName: w.tee_name ?? w.teeName ?? null,
        holeOverrides: w.hole_overrides ?? w.holeOverrides ?? null,
      })),
      scores: (scoresRes.data || []).map((s) => ({
        id: s.id,
        weekId: s.week_id,
        teamId: s.team_id,
        payload: s.payload,
        submittedBy: s.submitted_by,
        submittedAt: s.submitted_at || s.submittedAt || null,
        updatedAt: s.updated_at,
      })),
    });
  }

  function mapCourse(c) {
    return {
      id: c.id,
      name: c.name,
      holes: c.holes,
      isExample: c.is_example,
      slug: c.slug || null,
      location: c.location || null,
      tees: c.tees || [],
      defaultTee: c.default_tee ?? c.defaultTee ?? null,
      photo: c.photo || null,
      photoCredit: c.photo_credit ?? c.photoCredit ?? null,
      sources: c.sources || [],
      verification: c.verification || c.verified || null,
      verificationNote: c.verification_note ?? c.verificationNote ?? null,
    };
  }

  function mapProfile(p) {
    return {
      id: p.id,
      email: p.email,
      username: p.username,
      mustReset: Boolean(p.must_reset ?? p.mustReset),
      name: p.name,
      role: p.role,
      teamId: p.team_id,
      startingHandicap: p.starting_handicap,
      startingScores: p.starting_scores || [],
      handicapOverride: p.handicap_override,
      isExample: Boolean(p.is_example),
    };
  }

  async function currentUser() {
    const { data: sessionData } = await sb.auth.getSession();
    const session = sessionData?.session;
    if (!session) return { user: null };
    const { data: profile, error } = await sb.from("profiles").select("*").eq("id", session.user.id).single();
    if (error) throw new Error(error.message);
    let team = null;
    if (profile.team_id) {
      const { data: t } = await sb.from("teams").select("*").eq("id", profile.team_id).single();
      const { data: mates } = await sb.from("public_profiles").select("id,name,team_id").eq("team_id", profile.team_id);
      if (t) team = { id: t.id, name: t.name, joinCode: t.join_code, players: (mates || []).map((m) => ({ id: m.id, name: m.name })) };
    }
    const state = await loadState();
    const hcp = state.handicaps?.[profile.id] || null;
    return {
      user: {
        id: profile.id,
        email: profile.email,
        username: profile.username,
        mustReset: Boolean(profile.must_reset),
        name: profile.name,
        role: profile.role,
        teamId: profile.team_id,
        team,
        startingHandicap: profile.starting_handicap,
        startingScores: profile.starting_scores || [],
        handicapOverride: profile.handicap_override,
        handicap: hcp,
      },
    };
  }

  return {
    kind: "supabase",
    getState: loadState,
    me: currentUser,
    async signup(body) {
      const username = String(body.username || "").trim().toLowerCase();
      const { data, error } = await sb.auth.signUp({
        email: usernameEmail(username),
        password: body.password,
        options: {
          data: {
            name: body.name,
            username,
            starting_handicap: body.startingHandicap ?? null,
            starting_scores: body.startingScores || [],
          },
        },
      });
      if (error) throw new Error(friendlyAuthError(error));
      if (!data.session) {
        throw new Error("Account created, but sign-in did not finish. Ask the commissioner to turn off Confirm email in Supabase Authentication → Providers → Email.");
      }
      const { error: fnErr } = await sb.rpc("complete_signup", {
        team_name: body.teamName || null,
        join_code: body.joinCode || null,
        starting_handicap: body.startingHandicap === "" || body.startingHandicap == null ? null : Number(body.startingHandicap),
        starting_scores: body.startingScores || [],
        display_name: body.name,
      });
      if (fnErr) throw new Error(fnErr.message);
      return currentUser();
    },
    async login(body) {
      const username = String(body.username || "").trim().toLowerCase();
      const pending = await this.resetPending(username);
      if (pending.mustReset) return { mustReset: true, username };
      const { error } = await sb.auth.signInWithPassword({ email: usernameEmail(username), password: body.password });
      if (error) throw new Error("Username or password is incorrect.");
      return currentUser();
    },
    async resetPending(username) {
      const { data, error } = await sb.rpc("password_reset_pending", { p_username: String(username || "").trim().toLowerCase() });
      if (error) throw new Error(error.message);
      return { mustReset: Boolean(data) };
    },
    async completePasswordReset(body) {
      const username = String(body.username || "").trim().toLowerCase();
      const { error } = await sb.rpc("complete_password_reset", { p_username: username, p_password: body.password });
      if (error) throw new Error(error.message);
      const signed = await sb.auth.signInWithPassword({ email: usernameEmail(username), password: body.password });
      if (signed.error) throw new Error(signed.error.message);
      return currentUser();
    },
    async logout() {
      await sb.auth.signOut();
      return { ok: true };
    },
    async createTeam(name) {
      const { error } = await sb.rpc("complete_signup", { team_name: name, join_code: null, starting_handicap: null, starting_scores: [], display_name: null });
      if (error) throw new Error(error.message);
      return currentUser();
    },
    async joinTeam(code) {
      const { error } = await sb.rpc("complete_signup", { team_name: null, join_code: code, starting_handicap: null, starting_scores: [], display_name: null });
      if (error) throw new Error(error.message);
      return currentUser();
    },
    async saveScores(weekId, body) {
      const { error } = await sb.rpc("save_team_score", { week: weekId, team: body.teamId || null, card: body });
      if (error) throw new Error(error.message);
      return { ok: true };
    },
    async adminState() {
      const { data, error } = await sb.rpc("admin_state");
      if (error) throw new Error(error.message);
      const state = await loadState();
      const hcps = state.handicaps || {};
      const players = (data.players || []).map((p) => ({
        ...p,
        handicap: hcps[p.id] || null,
      }));
      return { ...data, players };
    },
    async saveSettings(body) {
      const { error } = await sb.rpc("admin_save_settings", { patch: body });
      if (error) throw new Error(error.message);
      return { settings: body };
    },
    async createCourse(body) {
      const { data, error } = await sb.rpc("admin_upsert_course", { course_id: null, course_name: body.name, course_holes: body.holes });
      if (error) throw new Error(error.message);
      return { course: data };
    },
    async updateCourse(id, body) {
      const { data, error } = await sb.rpc("admin_upsert_course", { course_id: id, course_name: body.name, course_holes: body.holes });
      if (error) throw new Error(error.message);
      return { course: data };
    },
    async createWeek(body) {
      const { data, error } = await sb.rpc("admin_upsert_week", { week_id: null, week: body });
      if (error) throw new Error(error.message);
      return { week: data };
    },
    async updateWeek(id, body) {
      const { data, error } = await sb.rpc("admin_upsert_week", { week_id: id, week: body });
      if (error) throw new Error(error.message);
      return { week: data };
    },
    async createTeamAdmin(name) {
      const { data, error } = await sb.rpc("admin_create_team", { team_name: name });
      if (error) throw new Error(error.message);
      return { team: data };
    },
    async deleteTeam(id) {
      const { error } = await sb.rpc("admin_delete_team", { team: id });
      if (error) throw new Error(error.message);
      return { ok: true };
    },
    async resetJoinCode(id) {
      const { data, error } = await sb.rpc("admin_reset_join_code", { team: id });
      if (error) throw new Error(error.message);
      return { joinCode: data, team: { join_code: data } };
    },
    async updatePlayer(id, body) {
      const { error } = await sb.rpc("admin_update_player", { player: id, patch: body });
      if (error) throw new Error(error.message);
      return { ok: true };
    },
    async resetPassword(id) {
      const { error } = await sb.rpc("admin_mark_password_reset", { player: id });
      if (error) throw new Error(error.message);
      return { ok: true, mustReset: true };
    },
    async deleteScore(weekId, teamId) {
      const { error } = await sb.rpc("admin_delete_score", { week: weekId, team: teamId });
      if (error) throw new Error(error.message);
      return { ok: true };
    },
    async removeExampleData() {
      const { error } = await sb.rpc("admin_remove_example_data");
      if (error) throw new Error(error.message);
      return { ok: true };
    },
  };
}

export function createApi(config) {
  if (usesSupabase(config)) return supabaseApi(config);
  return restApi(config.apiUrl || "");
}

export { buildPlayerHandicaps };
