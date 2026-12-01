import { createApi, isConfigured, usesSupabase } from "./api.js";
import { formatToPar, formatWhen, formatPoints } from "./state.js";

const config = window.LEAGUE_CONFIG || {};
const api = createApi(config);

const app = document.getElementById("app");
const logo = document.getElementById("league-logo");
if (logo) {
  const mark = () => {
    if (logo.naturalWidth) logo.parentElement.classList.add("has-logo");
  };
  logo.addEventListener("load", mark);
  logo.addEventListener("error", () => logo.parentElement.classList.remove("has-logo"));
  mark();
}

const state = {
  data: null,
  user: null,
  admin: null,
  view: "standings",
  weekId: null,
  adminTab: "weeks",
  error: "",
  notice: "",
  busy: false,
};

function esc(s) {
  return String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function routeFromHash() {
  const hash = (location.hash || "#standings").slice(1);
  const [view, id] = hash.split("/");
  state.view = view || "standings";
  if (id) state.weekId = id;
}

function go(view) {
  location.hash = view;
}

function setNav() {
  const map = {
    standings: "standings",
    week: "week",
    how: "how",
    signin: "signin",
    signup: "signup",
    account: "account",
    admin: "account",
  };
  document.querySelectorAll("#main-nav a").forEach((a) => {
    a.classList.toggle("active", a.dataset.nav === (map[state.view] || state.view));
  });
  const session = document.getElementById("nav-session");
  if (state.user) {
    session.href = state.user.role === "commissioner" ? "#admin" : "#account";
    session.dataset.nav = "account";
    session.textContent = state.user.role === "commissioner" ? "Admin" : "My team";
  } else {
    session.href = "#signin";
    session.dataset.nav = "signin";
    session.textContent = "Sign in";
  }
}

function banner() {
  const el = document.getElementById("setup-banner");
  if (isConfigured(config)) {
    el.classList.add("hidden");
    el.textContent = "";
    return;
  }
  el.classList.remove("hidden");
  el.innerHTML = "This site is not connected to the league database yet. Add your Supabase URL and anon key to <code>docs/config.js</code>, or run <code>npm start</code> locally.";
}

function flash(kind, msg) {
  if (kind === "error") state.error = msg;
  else state.notice = msg;
}

function alerts() {
  const bits = [];
  if (state.error) bits.push(`<div class="notice error">${esc(state.error)}</div>`);
  if (state.notice) bits.push(`<div class="notice ok">${esc(state.notice)}</div>`);
  state.error = "";
  state.notice = "";
  return bits.join("");
}

function applyLeagueName() {
  const name = state.data?.leagueName || "GBMO Winter Sim League";
  document.title = name;
  const script = document.getElementById("league-script");
  if (script) script.textContent = name;
  const sub = document.getElementById("league-sub");
  if (sub) {
    sub.textContent = "";
    sub.hidden = true;
  }
}

async function refresh() {
  state.data = await api.getState();
  applyLeagueName();
  try {
    const me = await api.me();
    state.user = me?.user || null;
  } catch {
    state.user = null;
  }
  if (state.user?.role === "commissioner") {
    try { state.admin = await api.adminState(); }
    catch { state.admin = null; }
  } else {
    state.admin = null;
  }
}

function currentWeek() {
  const weeks = state.data?.weeks || [];
  if (state.weekId && weeks.some((w) => w.id === state.weekId)) {
    return weeks.find((w) => w.id === state.weekId);
  }
  const open = [...weeks].reverse().find((w) => w.status?.open) || [...weeks].reverse().find((w) => w.status?.reason !== "not-open");
  return open || weeks[0] || null;
}

function statusPill(status) {
  if (!status) return "";
  if (status.open) return `<span class="pill open">Open for scores</span>`;
  if (status.reason === "not-open") return `<span class="pill">Opens ${esc(formatWhen(status.opensAt))}</span>`;
  if (status.reason === "commissioner-lock") return `<span class="pill locked">Locked by commissioner</span>`;
  return `<span class="pill locked">Scoring locked</span>`;
}

function dropBlurb(d, s) {
  const start = s.dropStartWeek ?? 8;
  const drops = s.drops ?? 3;
  if (d.openedWeekCount < start) {
    return `every week counts until week ${start}, then ${drops} lowest weeks drop`;
  }
  return `dropping each team’s ${drops} lowest weeks (started at week ${start})`;
}

function renderStandings() {
  const d = state.data;
  const s = d.settings;
  const rows = d.standings || [];
  const weeks = d.weeks || [];
  app.innerHTML = `
    <p class="kicker">Season standings</p>
    <h1>${esc(d.leagueName)}</h1>
    <p class="lede">Two-person net best ball, scored with <strong>FedEx Cup-style points</strong>. Every week pays the same table (500 for the win). The final week, <strong>The Masters</strong>, pays double. A missed week is worth 0. Drops start at week ${s.dropStartWeek ?? 8}: each team’s ${s.drops ?? 3} lowest weeks come off, including The Masters if that is one of them.</p>
    ${alerts()}
    <div class="panel">
      <p class="muted" style="margin-top:0">${rows.length} teams · ${d.openedWeekCount} week${d.openedWeekCount === 1 ? "" : "s"} opened · ${dropBlurb(d, s)}</p>
      <div class="table-wrap">
        <table class="sheet">
          <thead>
            <tr>
              <th>#</th>
              <th>Team</th>
              <th>Players</th>
              <th class="num">Pts</th>
              <th class="num">Net</th>
              <th class="num">Gross</th>
              <th class="num">Weeks counted</th>
            </tr>
          </thead>
          <tbody>
            ${rows.map((t) => `
              <tr class="${state.user?.teamId === t.teamId ? "me" : ""}">
                <td class="rank">${t.rank}</td>
                <td><strong>${esc(t.name)}</strong>${t.isExample ? ' <span class="pill">Example</span>' : ""}</td>
                <td>${t.players.map((p) => `${esc(p.name)} <span class="muted">(${p.playing})</span>`).join("<br>")}</td>
                <td class="num"><strong>${esc(formatPoints(t.points))}</strong></td>
                <td class="num ${parClass(t.netToPar)}">${esc(formatToPar(t.netToPar))}</td>
                <td class="num ${parClass(t.grossToPar)}">${esc(formatToPar(t.grossToPar))}</td>
                <td class="num">${t.weeksCounted}</td>
              </tr>
            `).join("") || `<tr><td colspan="7">No teams yet. Sign up to start one.</td></tr>`}
          </tbody>
        </table>
      </div>
    </div>
    ${weekBreakdown(rows, weeks)}
  `;
}

function parClass(n) {
  if (n == null || !Number.isFinite(n)) return "to-par";
  if (n < 0) return "to-par under";
  if (n > 0) return "to-par over";
  return "to-par";
}

function weekBreakdown(rows, weeks) {
  if (!weeks.length || !rows.length) return "";
  return `
    <div class="panel">
      <h2>Week by week</h2>
      <p class="muted">Numbers are FedEx-style points. Struck-through weeks are dropped. A dash is a missed or incomplete week (0 points).</p>
      <div class="table-wrap">
        <table class="sheet">
          <thead>
            <tr>
              <th>Team</th>
              ${weeks.map((w) => `<th class="num">${esc(w.label)}${w.isMasters ? "<br><span class=\"muted\">Masters</span>" : ""}</th>`).join("")}
            </tr>
          </thead>
          <tbody>
            ${rows.map((t) => `
              <tr>
                <td>${esc(t.name)}</td>
                ${(t.weekly || []).map((w) => {
                  const val = w.missed ? "—" : formatPoints(w.points);
                  return `<td class="num ${w.dropped ? "dropped" : ""}">${esc(val)}</td>`;
                }).join("")}
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderWeek() {
  const d = state.data;
  const weeks = d.weeks || [];
  const week = currentWeek();
  state.weekId = week?.id || null;
  const canEnter = Boolean(state.user && week && (week.status?.open || state.user.role === "commissioner") && (state.user.teamId || state.user.role === "commissioner"));
  const myTeamId = state.user?.teamId;
  const myCard = week?.field?.find((c) => c.teamId === myTeamId);
  app.innerHTML = `
    <p class="kicker">Weekly scorecards</p>
    <h1>${week ? esc(week.label) : "This week"}</h1>
    <p class="lede">${week ? `${esc(week.courseName)} · ${sideLabel(week.side)} · Par ${week.par}${week.isMasters ? " · <strong>The Masters — double points</strong>" : ""} · Enter scores within two weeks of the week opening.` : "The commissioner has not opened a week yet."}</p>
    ${alerts()}
    <div class="week-tabs">
      ${weeks.map((w) => `<button data-week="${w.id}" class="${w.id === week?.id ? "active" : ""}">${esc(w.label)}</button>`).join("") || `<span class="muted">No weeks yet.</span>`}
    </div>
    ${week ? `<div class="panel"><div class="row" style="align-items:center;justify-content:space-between">
      <div>${statusPill(week.status)} <span class="muted">Entry window closes ${esc(formatWhen(week.status?.deadline, d.settings.timezone))} (America/New_York).</span></div>
    </div></div>` : ""}
    ${canEnter && week ? renderEntryForm(week, myCard) : !state.user && week ? `<div class="notice">Sign in to enter your team’s scores while the window is open. Standings stay public.</div>` : ""}
    ${week ? renderField(week) : ""}
  `;
  app.querySelectorAll("[data-week]").forEach((btn) => {
    btn.onclick = () => { state.weekId = btn.dataset.week; go(`week/${btn.dataset.week}`); };
  });
  bindEntryForm(week, myCard);
}

function sideLabel(side) {
  if (side === "front") return "Front 9";
  if (side === "back") return "Back 9";
  return "9 holes";
}

function renderEntryForm(week, card) {
  const team = card || { players: [], result: { holes: week.nine.map((h) => ({ par: h.par, si: h.si })) } };
  const players = (team.players && team.players.length ? team.players : (state.user?.team?.players || [])).slice(0, 2);
  if (!players.length && state.user?.role !== "commissioner") {
    return `<div class="panel"><p>Join or create a two-person team before entering scores.</p></div>`;
  }
  return `
    <div class="panel" id="entry-panel">
      <h2>Enter ${esc(team.teamName || state.user?.team?.name || "your team")} scores</h2>
      <p class="muted">Gross strokes per hole. Net applies your playing handicap (${players.map((p) => `${esc(p.name)} ${p.playing ?? ""}`).join(", ")}). Team score is the lower of the two partners on each hole.</p>
      ${scoreTable(week, team, true)}
      <div class="actions">
        <button class="btn" id="save-scores"${state.busy ? " disabled" : ""}>Save scorecard</button>
      </div>
    </div>
  `;
}

function scoreTable(week, card, editable) {
  const holes = week.nine;
  const p1 = card.players?.[0];
  const p2 = card.players?.[1];
  const res = card.result || { holes: holes.map(() => ({})) };
  const cell = (player, i) => {
    if (!player) return "<td></td>";
    const val = player.holes?.[i] ?? "";
    if (!editable) return `<td class="num">${val === "" || val == null ? "—" : esc(val)}</td>`;
    return `<td><input inputmode="numeric" data-player="${player.id}" data-hole="${i}" value="${esc(val)}" /></td>`;
  };
  return `
    <div class="score-grid">
      <table class="sheet">
        <thead>
          <tr>
            <th></th>
            ${holes.map((h, i) => `<th class="num hole-h">H${i + 1}<br>Par ${h.par} · SI ${h.si}</th>`).join("")}
            <th class="num">Total</th>
            <th class="num">To par</th>
          </tr>
        </thead>
        <tbody>
          ${p1 ? `<tr><td>${esc(p1.name)} <span class="muted">Hcp ${p1.playing ?? p1.handicap ?? ""}</span></td>${holes.map((_, i) => cell(p1, i)).join("")}<td class="num" id="p1-tot"></td><td></td></tr>` : ""}
          ${p2 ? `<tr><td>${esc(p2.name)} <span class="muted">Hcp ${p2.playing ?? p2.handicap ?? ""}</span></td>${holes.map((_, i) => cell(p2, i)).join("")}<td class="num" id="p2-tot"></td><td></td></tr>` : ""}
          <tr class="team-row"><td>Team gross</td>${res.holes.map((h) => `<td class="num">${h.teamGross ?? "—"}</td>`).join("")}<td class="num">${card.result?.teamGross ?? "—"}</td><td class="num ${parClass(card.result?.grossToPar)}">${esc(formatToPar(card.result?.grossToPar))}</td></tr>
          <tr class="team-row"><td>Team net</td>${res.holes.map((h) => `<td class="num">${h.teamNet ?? "—"}</td>`).join("")}<td class="num">${card.result?.teamNet ?? "—"}</td><td class="num ${parClass(card.result?.netToPar)}">${esc(formatToPar(card.result?.netToPar))}</td></tr>
        </tbody>
      </table>
    </div>
  `;
}

function bindEntryForm(week, card) {
  const save = document.getElementById("save-scores");
  if (!save || !week) return;
  save.onclick = async () => {
    try {
      state.busy = true;
      const players = {};
      document.querySelectorAll("#entry-panel input[data-player]").forEach((inp) => {
        const id = inp.dataset.player;
        if (!players[id]) players[id] = { id, holes: Array(week.nine.length).fill(null) };
        const v = inp.value.trim();
        players[id].holes[Number(inp.dataset.hole)] = v === "" ? null : Number(v);
      });
      await api.saveScores(week.id, { teamId: card?.teamId || state.user?.teamId, players: Object.values(players) });
      flash("ok", "Scorecard saved. Everyone will see it on the standings.");
      await refresh();
      render();
    } catch (err) {
      state.busy = false;
      flash("error", err.message);
      render();
    }
  };
}

function renderField(week) {
  const cards = week.field || [];
  return `
    <div class="panel">
      <h2>Field</h2>
      <div class="table-wrap">
        <table class="sheet">
          <thead><tr><th>#</th><th>Team</th><th>Players</th><th class="num">Gross</th><th class="num">Net</th><th class="num">Pts</th><th></th></tr></thead>
          <tbody>
            ${[...cards].sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || String(a.teamName||"").localeCompare(String(b.teamName||""))).map((c) => `
              <tr>
                <td class="rank">${c.missed || c.place == null ? "—" : (c.tied ? `T${c.place}` : c.place)}</td>
                <td>${esc(c.teamName)}</td>
                <td>${c.players.map((p) => esc(p.name)).join(" / ") || "—"}</td>
                <td class="num ${parClass(c.result?.grossToPar)}">${c.missed ? "—" : esc(formatToPar(c.result.grossToPar))}</td>
                <td class="num ${parClass(c.result?.netToPar)}">${c.missed ? "—" : esc(formatToPar(c.result.netToPar))}</td>
                <td class="num">${c.missed ? "—" : esc(formatPoints(c.points))}</td>
                <td>${c.missed ? `<span class="pill">No card</span>` : `<span class="pill">Posted</span>`}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function renderHow() {
  const s = state.data?.settings || {};
  const pct = s.allowancePercent ?? 80;
  const minRounds = s.minLeagueRounds ?? 5;
  const best = s.bestCount ?? 3;
  const recent = s.recentRounds ?? 5;
  const drops = s.drops ?? 3;
  const dropStart = s.dropStartWeek ?? 8;
  const entry = s.entryDays ?? 14;
  app.innerHTML = `
    <p class="kicker">Format</p>
    <h1>How the league works</h1>
    <p class="lede">A two-person best-ball simulator league, 9 holes each week, with 9-hole handicaps and a FedEx Cup-style points season that lets you miss a few nights.</p>
    ${alerts()}
    <div class="panel how-block">
      <h2>Best ball</h2>
      <p>Each partner plays their own ball over <strong>9 holes</strong>. The team score on a hole is the <strong>lower of the two scores</strong>. We post both <strong>gross</strong> (as played) and <strong>net</strong> (after handicap strokes). Weekly finishes, and the points that go with them, are based on net score.</p>
    </div>
    <div class="panel how-block">
      <h2>Handicaps</h2>
      <p>All handicaps in this league are <strong>9-hole handicaps</strong>. If you keep an 18-hole handicap, enter half of that number. Only provide a handicap if you keep it regularly through a league, GHIN, 18Birdies, or a similar app.</p>
      <p>Everyone plays off <strong>${pct}%</strong> of their 9-hole handicap. Playing handicap is that result rounded to the nearest stroke. Strokes fall on the hardest holes of the nine being played (stroke index). If the handicap is more than 9, the hardest holes get a second stroke.</p>
      <p>The handicap you enter at sign-up (or the one built from your recent 9-hole scores) is treated as <strong>${minRounds} starting rounds</strong> in the calculation. Each nine you post in the league replaces one of those starting rounds, oldest first. After ${minRounds} league nines, the handicap is based only on league play. In every case we take the average of your <strong>best ${best} differentials</strong> from the most recent <strong>${recent}</strong> rounds in that mix, then apply ${pct}%. A differential is strokes minus par for that nine. When you enter recent scores at sign-up, each score is assumed to be a <strong>par 36 nine</strong>.</p>
      <p>The commissioner can override any player’s 9-hole handicap. The ${pct}% allowance still applies to an override.</p>
    </div>
    <div class="panel how-block">
      <h2>Score entry window</h2>
      <p>When the commissioner opens a week, teams have <strong>${entry} days</strong> (two weeks, by default) to post that week’s scorecard. After that the week is locked. The commissioner can still edit, unlock, or lock a week.</p>
    </div>
    <div class="panel how-block">
      <h2>Season points</h2>
      <p>Standings follow a <strong>FedEx Cup-style</strong> points table. Every week uses the same official PGA Tour regular-event distribution: <strong>500 points for first</strong>, 300 for second, 190 for third, and so on down the field. Teams that tie a finish <strong>split the points</strong> for the tied places (for example, a two-way tie for first shares 500 and 300, so each team gets 400). A missed or incomplete week is worth <strong>0 points</strong>.</p>
      <p>The final week is <strong>The Masters</strong> and pays <strong>double</strong> (1,000 for the win). The commissioner marks that week on the schedule.</p>
    </div>
    <div class="panel how-block">
      <h2>Dropped weeks</h2>
      <p>Every week counts until week <strong>${dropStart}</strong>. From week ${dropStart} onward, each team’s <strong>${drops} lowest-point weeks are dropped</strong>, including The Masters if that is one of them. A missed week (0 points) is usually dropped first. If a team misses more weeks than they can drop, the leftover misses stay in the total as 0 points.</p>
    </div>
    <div class="panel how-block">
      <h2>Sign-in</h2>
      <p>Anyone can view standings with the link. To enter or edit your team’s scores, sign in with a <strong>username and password</strong> — you do not need to give an email address. Each player belongs to a two-person team: create a team and share the join code with your partner, or enter their code when you sign up.</p>
      <p>If you forget your password, the commissioner can press <strong>Reset password</strong> next to your name. The next time you sign in with that username, you will be asked to choose a new password before you can go further. While a reset is pending, anyone who knows the username can set the new password, so sign in soon after it is flagged.</p>
    </div>
  `;
}

function renderAuth(mode) {
  const signup = mode === "signup";
  app.innerHTML = `
    <p class="kicker">${signup ? "Join the league" : "Welcome back"}</p>
    <h1>${signup ? "Sign up" : "Sign in"}</h1>
    <p class="lede">${signup ? "Pick a username and password. Create a two-person team or join your partner with their join code." : "Sign in with your username to enter scores for your team. Standings stay public."}</p>
    ${alerts()}
    <div class="panel">
      <div class="grid-2">
        ${signup ? `<div class="field"><label>Name</label><input id="f-name" autocomplete="name" /></div>` : ""}
        <div class="field"><label>Username</label><input id="f-username" type="text" autocomplete="username" /></div>
        <div class="field"><label>Password</label><input id="f-password" type="password" autocomplete="${signup ? "new-password" : "current-password"}" /></div>
      </div>
      ${signup ? `
        <div class="grid-2" style="margin-top:16px">
          <div class="field"><label>Create a team name (or leave blank if joining)</label><input id="f-team" placeholder="Team name" /></div>
          <div class="field"><label>Or join with a team code</label><input id="f-code" placeholder="ABC123" /></div>
        </div>
        <div class="field" style="margin-top:16px">
          <label>Do you keep a handicap?</label>
          <select id="f-keep-hcp">
            <option value="">Select one</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </div>
        <div id="hcp-yes" class="hidden" style="margin-top:12px">
          <div class="field">
            <label>9-hole handicap</label>
            <input id="f-hcp" inputmode="decimal" placeholder="e.g. 8" />
            <p class="muted">Enter your 9-hole handicap, which is half of your usual 18-hole handicap. Only enter one if you keep it regularly through a league, GHIN, 18Birdies, or a similar app.</p>
          </div>
        </div>
        <div id="hcp-no" class="hidden" style="margin-top:12px">
          <p class="muted" style="margin-top:0">Enter recent 9-hole scores. Each score is assumed to be a par 36 nine.</p>
          <div class="row" id="recent-scores">
            ${[1,2,3,4,5].map((i) => `<div class="field"><label>Score ${i}</label><input data-score="${i}" inputmode="numeric" placeholder="40" /></div>`).join("")}
          </div>
        </div>
      ` : ""}
      <div class="actions">
        <button class="btn" id="auth-go">${signup ? "Create account" : "Sign in"}</button>
        <button class="btn secondary" id="auth-toggle">${signup ? "Already have an account? Sign in" : "Need an account? Sign up"}</button>
      </div>
    </div>
  `;
  document.getElementById("auth-toggle").onclick = () => go(signup ? "signin" : "signup");
  document.getElementById("auth-go").onclick = () => submitAuth(signup);
  const keep = document.getElementById("f-keep-hcp");
  if (keep) {
    const toggle = () => {
      document.getElementById("hcp-yes").classList.toggle("hidden", keep.value !== "yes");
      document.getElementById("hcp-no").classList.toggle("hidden", keep.value !== "no");
    };
    keep.onchange = toggle;
    toggle();
  }
  app.querySelectorAll("input, select").forEach((inp) => {
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") submitAuth(signup); });
  });
}

async function submitAuth(signup) {
  try {
    const username = document.getElementById("f-username").value.trim();
    const password = document.getElementById("f-password")?.value || "";
    if (signup) {
      const keep = document.getElementById("f-keep-hcp")?.value;
      if (keep !== "yes" && keep !== "no") throw new Error("Please say whether you keep a handicap.");
      let startingHandicap = null;
      const startingScores = [];
      if (keep === "yes") {
        const hcp = document.getElementById("f-hcp").value.trim();
        if (hcp === "" || !Number.isFinite(Number(hcp))) throw new Error("Enter your 9-hole handicap.");
        startingHandicap = Number(hcp);
      } else {
        document.querySelectorAll("[data-score]").forEach((inp) => {
          const score = inp.value.trim();
          if (score) startingScores.push({ score: Number(score), par: 36 });
        });
        if (!startingScores.length) throw new Error("Enter at least one recent 9-hole score. Each score is assumed to be a par 36 nine.");
        if (startingScores.some((r) => !Number.isFinite(r.score))) throw new Error("Recent scores must be numbers.");
      }
      await api.signup({
        name: document.getElementById("f-name").value.trim(),
        username,
        password,
        teamName: document.getElementById("f-team").value.trim(),
        joinCode: document.getElementById("f-code").value.trim(),
        startingHandicap,
        startingScores,
      });
      flash("ok", "Welcome to the league.");
    } else {
      const pending = await api.resetPending(username);
      if (pending.mustReset) {
        state.resetUsername = username;
        state.view = "reset";
        renderReset();
        setNav();
        return;
      }
      const result = await api.login({ username, password });
      if (result.mustReset) {
        state.resetUsername = username;
        state.view = "reset";
        renderReset();
        setNav();
        return;
      }
      flash("ok", "Signed in.");
    }
    await refresh();
    go(state.user?.role === "commissioner" ? "admin" : "account");
  } catch (err) {
    flash("error", err.message);
    render();
  }
}

function renderReset() {
  const username = state.resetUsername || "";
  app.innerHTML = `
    <p class="kicker">Password reset</p>
    <h1>Set a new password</h1>
    <p class="lede">The commissioner flagged <strong>${esc(username)}</strong> for a reset. Choose a new password of at least 8 characters.</p>
    ${alerts()}
    <div class="panel">
      <div class="grid-2">
        <div class="field"><label>New password</label><input id="f-new-password" type="password" autocomplete="new-password" /></div>
        <div class="field"><label>Confirm password</label><input id="f-new-password-2" type="password" autocomplete="new-password" /></div>
      </div>
      <div class="actions">
        <button class="btn" id="save-new-password">Save password and sign in</button>
        <button class="btn secondary" id="cancel-reset">Back to sign in</button>
      </div>
    </div>
  `;
  document.getElementById("cancel-reset").onclick = () => { state.resetUsername = ""; go("signin"); };
  const save = async () => {
    const a = document.getElementById("f-new-password").value;
    const b = document.getElementById("f-new-password-2").value;
    if (a.length < 8) { flash("error", "Password must be at least 8 characters."); renderReset(); return; }
    if (a !== b) { flash("error", "Those passwords do not match."); renderReset(); return; }
    try {
      await api.completePasswordReset({ username, password: a });
      flash("ok", "Password updated. You are signed in.");
      state.resetUsername = "";
      await refresh();
      go(state.user?.role === "commissioner" ? "admin" : "account");
    } catch (err) {
      flash("error", err.message);
      renderReset();
    }
  };
  document.getElementById("save-new-password").onclick = save;
  app.querySelectorAll("input").forEach((inp) => {
    inp.addEventListener("keydown", (e) => { if (e.key === "Enter") save(); });
  });
}

function renderAccount() {
  const u = state.user;
  if (!u) { renderAuth("signin"); return; }
  const team = u.team;
  app.innerHTML = `
    <p class="kicker">Your account</p>
    <h1>${esc(u.name)}</h1>
    <p class="lede">@${esc(u.username || u.email || "")}${u.role === "commissioner" ? " · Commissioner" : ""}</p>
    ${alerts()}
    <div class="panel">
      <h2>Handicap</h2>
      <p>Playing handicap: <strong>${u.handicap?.playing ?? "—"}</strong> · Index (before ${esc(String(state.data?.settings?.allowancePercent ?? 80))}%): <strong>${u.handicap?.raw ?? u.handicap?.value ?? "—"}</strong> (${esc(sourceLabel(u.handicap?.source))})</p>
      <p class="muted">Starting handicap: ${u.startingHandicap ?? u.handicap?.starting ?? "—"} ${u.handicapOverride != null ? `· Commissioner override: ${u.handicapOverride}` : ""}</p>
    </div>
    <div class="panel">
      <h2>Team</h2>
      ${team ? `
        <p><strong>${esc(team.name)}</strong></p>
        <p>${team.players.map((p) => esc(p.name)).join(" and ")}</p>
        <p>Partner join code: <strong>${esc(team.joinCode)}</strong></p>
        <p class="muted">Share that code with your partner so they can sign up and join this team. A team has at most two players.</p>
      ` : `
        <p>You are not on a team yet.</p>
        <div class="grid-2">
          <div class="field"><label>Create a team</label><input id="new-team" placeholder="Team name" /></div>
          <div class="field"><label>Or join a code</label><input id="join-code" placeholder="ABC123" /></div>
        </div>
        <div class="actions">
          <button class="btn" id="do-create">Create team</button>
          <button class="btn secondary" id="do-join">Join team</button>
        </div>
      `}
    </div>
    <div class="actions">
      ${u.role === "commissioner" ? `<button class="btn" id="go-admin">Open commissioner tools</button>` : ""}
      <button class="btn secondary" id="do-logout">Sign out</button>
    </div>
  `;
  const logout = document.getElementById("do-logout");
  if (logout) logout.onclick = async () => { await api.logout(); state.user = null; go("standings"); await boot(); };
  const goAdmin = document.getElementById("go-admin");
  if (goAdmin) goAdmin.onclick = () => go("admin");
  const create = document.getElementById("do-create");
  if (create) create.onclick = async () => {
    try {
      await api.createTeam(document.getElementById("new-team").value.trim());
      await refresh(); flash("ok", "Team created."); render();
    } catch (e) { flash("error", e.message); render(); }
  };
  const join = document.getElementById("do-join");
  if (join) join.onclick = async () => {
    try {
      await api.joinTeam(document.getElementById("join-code").value.trim());
      await refresh(); flash("ok", "Joined team."); render();
    } catch (e) { flash("error", e.message); render(); }
  };
}

function sourceLabel(source) {
  return ({
    starting: "starting handicap",
    blended: "starting handicap blended with league rounds",
    league: "league rounds",
    override: "commissioner override",
    zero: "not set",
  })[source] || source || "—";
}

function formatPlayerHcp(p) {

  const h = p.handicap;
  if (!h) return "—";
  const hasNumber = (h.starting != null && Number.isFinite(Number(h.starting)))
    || (h.raw != null && Number.isFinite(Number(h.raw)))
    || (h.override != null && Number.isFinite(Number(h.override)))
    || (h.leagueRounds | 0) > 0
    || (h.source && h.source !== "zero");
  if (!hasNumber && (h.value == null || h.value === 0) && (h.playing == null || h.playing === 0)) return "—";
  const playing = h.playing ?? Math.round(Number(h.value) || 0);
  const raw = h.raw != null && Number.isFinite(Number(h.raw)) ? h.raw : (h.starting != null ? h.starting : null);
  const rawBit = raw != null ? ` <span class="muted">(${esc(String(raw))} hcp)</span>` : "";
  return `${esc(String(playing))}${rawBit}`;
}

function renderAdmin() {
  if (!state.user || state.user.role !== "commissioner") {
    app.innerHTML = `<div class="notice error">Commissioner sign-in required.</div>`;
    return;
  }
  const a = state.admin || {};
  const tab = state.adminTab;
  app.innerHTML = `
    <p class="kicker">Commissioner</p>
    <h1>League admin</h1>
    <p class="lede">Set courses and weeks, manage teams and handicaps, and override locked scorecards. Example data can be removed in one click.</p>
    ${alerts()}
    <div class="admin-tabs">
      ${["weeks","courses","teams","players","settings"].map((t) => `<button data-tab="${t}" class="${tab===t?"active":""}">${t}</button>`).join("")}
    </div>
    <div id="admin-body">${adminBody(tab, a)}</div>
  `;
  app.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { state.adminTab = b.dataset.tab; render(); });
  bindAdmin(tab, a);
}

function adminBody(tab, a) {
  if (tab === "settings") {
    const s = a.settings || state.data.settings;
    return `
      <div class="panel">
        <div class="grid-2">
          <div class="field"><label>League name</label><input id="s-name" value="${esc(s.leagueName || "")}" /></div>
          <div class="field"><label>Recent rounds used</label><input id="s-recent" value="${esc(s.recentRounds)}" /></div>
          <div class="field"><label>Best rounds kept</label><input id="s-best" value="${esc(s.bestCount)}" /></div>
          <div class="field"><label>Allowance percent</label><input id="s-pct" value="${esc(s.allowancePercent)}" /></div>
          <div class="field"><label>Starting rounds held in the handicap</label><input id="s-min-rounds" value="${esc(s.minLeagueRounds ?? 5)}" /><p class="muted">The starting handicap counts as this many rounds and is replaced, one at a time, as league nines are posted.</p></div>
          <div class="field"><label>Worst weeks dropped</label><input id="s-drops" value="${esc(s.drops)}" /></div>
          <div class="field"><label>Drops start at week</label><input id="s-drop-start" value="${esc(s.dropStartWeek ?? 8)}" /></div>
          <div class="field"><label>Score entry days after open</label><input id="s-entry" value="${esc(s.entryDays)}" /></div>
        </div>
        <div class="actions"><button class="btn" id="save-settings">Save settings</button></div>
      </div>
      <div class="panel">
        <h2>Example data</h2>
        <p class="muted">Sample teams, players, and weeks are labeled “Example” so you can try the app. Remove them before the real season starts.</p>
        <button class="btn danger" id="wipe-example">Remove all example data</button>
      </div>
    `;
  }
  if (tab === "courses") {
    return `
      <div class="panel">
        <h2>New course</h2>
        <div class="row">
          <div class="field"><label>Course name</label><input id="c-name" placeholder="Harbor Oaks (sim)" /></div>
          <div class="field"><label>Holes</label>
            <select id="c-count"><option value="9">9 holes</option><option value="18">18 holes</option></select>
          </div>
        </div>
        <div class="hole-editor" id="c-holes">${holeEditor(defaultHoles(9))}</div>
        <div class="actions"><button class="btn" id="add-course">Save course</button></div>
      </div>
      ${(a.courses || []).map((c) => `
        <div class="panel">
          <h3>${esc(c.name)} ${c.isExample || c.is_example ? `<span class="pill">Example</span>` : ""} · ${(c.holes||[]).length} holes</h3>
          <p class="muted">Par ${ (c.holes||[]).reduce((s,h)=>s+Number(h.par||0),0) }</p>
        </div>
      `).join("")}
    `;
  }
  if (tab === "weeks") {
    const courses = a.courses || [];
    return `
      <div class="panel">
        <h2>Open a week</h2>
        <div class="grid-2">
          <div class="field"><label>Label</label><input id="w-label" placeholder="Week 1" /></div>
          <div class="field"><label>Opens (date)</label><input id="w-open" placeholder="2026-12-07" /></div>
          <div class="field"><label>Course</label>
            <select id="w-course">${courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
          </div>
          <div class="field"><label>Nine</label>
            <select id="w-side">
              <option value="nine">9-hole course / first 9</option>
              <option value="front">Front 9</option>
              <option value="back">Back 9</option>
            </select>
          </div>
          <div class="field">
            <label>The Masters (double points)</label>
            <select id="w-masters">
              <option value="no">No — regular week (500 for the win)</option>
              <option value="yes">Yes — double points (1,000 for the win)</option>
            </select>
          </div>
        </div>
        <div class="actions"><button class="btn" id="add-week">Create week</button></div>
      </div>
      ${(a.weeks || state.data.weeks || []).map((w) => `
        <div class="panel">
          <h3>${esc(w.label)} · ${esc(w.courseName || w.course_name || "")} · ${sideLabel(w.side)} ${w.isMasters || w.is_masters ? `<span class="pill">Masters</span>` : ""}</h3>
          <p>Opens ${esc(formatWhen(w.opensAt || w.opens_at))} ${statusPill(w.status)} ${w.isExample || w.is_example ? `<span class="pill">Example</span>` : ""}</p>
          <div class="actions">
            <button class="btn secondary" data-lock="${w.id}" data-mode="locked">Lock now</button>
            <button class="btn secondary" data-lock="${w.id}" data-mode="open">Keep open</button>
            <button class="btn secondary" data-lock="${w.id}" data-mode="">Follow window</button>
            <button class="btn secondary" data-masters="${w.id}" data-on="${w.isMasters || w.is_masters ? "0" : "1"}">${w.isMasters || w.is_masters ? "Make regular week" : "Mark as The Masters"}</button>
          </div>
        </div>
      `).join("")}
    `;
  }
  if (tab === "teams") {
    return `
      <div class="panel">
        <h2>Add a team</h2>
        <div class="row">
          <div class="field"><label>Team name</label><input id="t-name" /></div>
          <button class="btn" id="add-team">Add team</button>
        </div>
      </div>
      <div class="table-wrap"><table class="sheet">
        <thead><tr><th>Team</th><th>Players</th><th>Join code</th><th></th></tr></thead>
        <tbody>
          ${(a.teams || []).map((t) => `
            <tr>
              <td>${esc(t.name)} ${t.is_example ? `<span class="pill">Example</span>` : ""}</td>
              <td>${(t.players||[]).map((p)=>esc(p.name)).join(", ") || "—"}</td>
              <td><code>${esc(t.joinCode || t.join_code)}</code></td>
              <td>
                <button class="btn secondary" data-reset="${t.id}">New code</button>
                <button class="btn danger" data-del-team="${t.id}">Remove</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
    `;
  }
  if (tab === "players") {
    return `
      <div class="table-wrap"><table class="sheet">
        <thead><tr><th>Name</th><th>Username</th><th>Team</th><th>Playing / Hcp</th><th>Override</th><th></th></tr></thead>
        <tbody>
          ${(a.players || []).map((p) => `
            <tr>
              <td>${esc(p.name)} ${p.role === "commissioner" ? `<span class="pill">Admin</span>` : ""} ${p.isExample ? `<span class="pill">Example</span>` : ""}</td>
              <td>@${esc(p.username || "")}${p.mustReset ? ' <span class="pill">Reset pending</span>' : ""}</td>
              <td>
                <select data-team-of="${p.id}">
                  <option value="">—</option>
                  ${(a.teams||[]).map((t)=>`<option value="${t.id}" ${t.id===p.teamId?"selected":""}>${esc(t.name)}</option>`).join("")}
                </select>
              </td>
              <td>${formatPlayerHcp(p)}</td>
              <td><input style="width:64px" data-override="${p.id}" value="${p.handicapOverride ?? ""}" placeholder="auto" title="9-hole handicap; the 80% allowance still applies" /></td>
              <td>
                <button class="btn secondary" data-save-player="${p.id}">Save</button>
                <button class="btn secondary" data-reset-pw="${p.id}">Reset password</button>
              </td>
            </tr>
          `).join("")}
        </tbody>
      </table></div>
    `;
  }
  return "";
}

function defaultHoles(n) {
  return Array.from({ length: n }, (_, i) => ({ par: 4, si: i + 1 }));
}

function holeEditor(holes) {
  return `<table><thead><tr><th></th>${holes.map((_,i)=>`<th>H${i+1}</th>`).join("")}</tr></thead>
    <tbody>
      <tr><td>Par</td>${holes.map((h,i)=>`<td><input data-par="${i}" value="${h.par}" /></td>`).join("")}</tr>
      <tr><td>SI</td>${holes.map((h,i)=>`<td><input data-si="${i}" value="${h.si}" /></td>`).join("")}</tr>
    </tbody></table>`;
}

function readHoleEditor(root, count) {
  const holes = [];
  for (let i = 0; i < count; i++) {
    holes.push({
      par: Number(root.querySelector(`[data-par="${i}"]`)?.value),
      si: Number(root.querySelector(`[data-si="${i}"]`)?.value),
    });
  }
  return holes;
}

function bindAdmin(tab, a) {
  const bind = async (id, fn) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.onclick = async () => {
      try { await fn(); await refresh(); flash("ok", "Saved."); render(); }
      catch (e) { flash("error", e.message); render(); }
    };
  };
  bind("save-settings", () => api.saveSettings({
    leagueName: document.getElementById("s-name").value.trim(),
    recentRounds: Number(document.getElementById("s-recent").value),
    bestCount: Number(document.getElementById("s-best").value),
    allowancePercent: Number(document.getElementById("s-pct").value),
    minLeagueRounds: Number(document.getElementById("s-min-rounds").value),
    drops: Number(document.getElementById("s-drops").value),
    dropStartWeek: Number(document.getElementById("s-drop-start").value),
    entryDays: Number(document.getElementById("s-entry").value),
  }));
  bind("wipe-example", async () => {
    if (!confirm("Remove all example teams, players, courses, and weeks?")) return;
    await api.removeExampleData();
  });
  const countSel = document.getElementById("c-count");
  if (countSel) {
    countSel.onchange = () => {
      document.getElementById("c-holes").innerHTML = holeEditor(defaultHoles(Number(countSel.value)));
    };
  }
  bind("add-course", () => api.createCourse({
    name: document.getElementById("c-name").value.trim(),
    holes: readHoleEditor(document.getElementById("c-holes"), Number(document.getElementById("c-count").value)),
  }));
  bind("add-week", () => api.createWeek({
    label: document.getElementById("w-label").value.trim(),
    opensAt: document.getElementById("w-open").value.trim(),
    courseId: document.getElementById("w-course").value,
    side: document.getElementById("w-side").value,
    isMasters: document.getElementById("w-masters").value === "yes",
  }));
  bind("add-team", () => api.createTeamAdmin(document.getElementById("t-name").value.trim()));
  app.querySelectorAll("[data-masters]").forEach((b) => {
    b.onclick = async () => {
      try {
        const on = b.dataset.on === "1";
        await api.updateWeek(b.dataset.masters, { isMasters: on });
        await refresh(); flash("ok", on ? "Marked as The Masters (double points)." : "Set back to a regular week."); render();
      } catch (e) { flash("error", e.message); render(); }
    };
  });
  app.querySelectorAll("[data-lock]").forEach((b) => {
    b.onclick = async () => {
      try {
        const mode = b.dataset.mode;
        await api.updateWeek(b.dataset.lock, { lockOverride: mode === "" ? null : mode });
        await refresh(); flash("ok", "Week updated."); render();
      } catch (e) { flash("error", e.message); render(); }
    };
  });
  app.querySelectorAll("[data-reset]").forEach((b) => {
    b.onclick = async () => { try { const r = await api.resetJoinCode(b.dataset.reset); flash("ok", `New join code: ${r.joinCode || r.team?.join_code || r.team?.joinCode}`); await refresh(); render(); } catch (e) { flash("error", e.message); render(); } };
  });
  app.querySelectorAll("[data-del-team]").forEach((b) => {
    b.onclick = async () => { if (!confirm("Remove this team?")) return; try { await api.deleteTeam(b.dataset.delTeam); await refresh(); render(); } catch (e) { flash("error", e.message); render(); } };
  });
  app.querySelectorAll("[data-save-player]").forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.savePlayer;
      try {
        await api.updatePlayer(id, {
          teamId: app.querySelector(`[data-team-of="${id}"]`)?.value || null,
          handicapOverride: app.querySelector(`[data-override="${id}"]`)?.value ?? "",
        });
        await refresh(); flash("ok", "Player saved."); render();
      } catch (e) { flash("error", e.message); render(); }
    };
  });
  app.querySelectorAll("[data-reset-pw]").forEach((b) => {
    b.onclick = async () => {
      if (!confirm("Flag this player so their next sign-in lets them set a new password? Anyone who knows the username can set it until they do.")) return;
      try { await api.resetPassword(b.dataset.resetPw); flash("ok", "Reset flagged. They can choose a new password the next time they sign in."); await refresh(); render(); }
      catch (e) { flash("error", e.message); render(); }
    };
  });
}

function render() {
  banner();
  setNav();
  routeFromHash();
  if (!state.data) {
    app.innerHTML = `<div class="panel"><p>Loading the league…</p></div>`;
    return;
  }
  if (state.view === "week") return renderWeek();
  if (state.view === "how") return renderHow();
  if (state.view === "signin") return renderAuth("signin");
  if (state.view === "signup") return renderAuth("signup");
  if (state.view === "reset") return renderReset();
  if (state.view === "account") return renderAccount();
  if (state.view === "admin") return renderAdmin();
  return renderStandings();
}

async function boot() {
  banner();
  routeFromHash();
  try {
    await refresh();
  } catch (err) {
    state.error = err.message || "Could not load the league.";
    app.innerHTML = `${alerts()}<div class="panel"><p>Check that the local server is running, or that Supabase is configured in <code>docs/config.js</code>.</p></div>`;
    return;
  }
  render();
}

window.addEventListener("hashchange", () => { routeFromHash(); render(); });
boot();
