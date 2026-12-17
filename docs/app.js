import { createApi, isConfigured, usesSupabase } from "./api.js?v=714b404-20261217T222533Z";
import { formatToPar, formatWhen, formatWhenTime, formatPoints } from "./state.js?v=714b404-20261217T222533Z";
import { playingHandicap, strokesOnHole, scoreEditStatus } from "./scoring.js?v=714b404-20261217T222533Z";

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
  editingWeekId: null,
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
    schedule: "schedule",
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
  const logout = document.getElementById("nav-logout");
  if (logout) {
    logout.classList.toggle("hidden", !state.user);
    logout.onclick = doLogout;
  }
}

async function doLogout() {
  try { await api.logout(); } catch {}
  state.user = null;
  state.admin = null;
  go("standings");
  await boot();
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

function sideLabel(side) {
  if (side === "front") return "Front 9";
  if (side === "back") return "Back 9";
  if (side === "18" || side === "all") return "18 holes";
  return "9 holes";
}

function formatYards(n) {
  if (n == null || !Number.isFinite(Number(n))) return "—";
  return `${Number(n).toLocaleString("en-US")} yards`;
}

function teeBlurb(week) {
  const tee = week?.tee;
  const name = week?.teeName || tee?.name;
  if (!name) return "";
  const yards = week.teeYards ?? tee?.total;
  const rating = [];
  if (tee?.rating != null) rating.push(`CR ${tee.rating}`);
  if (tee?.slope != null) rating.push(`slope ${tee.slope}`);
  return `${esc(name)} tees${yards ? ` · ${formatYards(yards)}` : ""}${rating.length ? ` · ${rating.join(" / ")}` : ""}`;
}

function demoPill(row) {
  if (row?.isExample || row?.is_example || row?.isDemo || row?.is_demo) return ` <span class="pill">Demo</span>`;
  return "";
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
                <td><strong>${esc(t.name)}</strong>${demoPill(t)}</td>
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

function weekNumber(week) {
  if (week?.isMasters) return 14;
  const m = String(week?.label || "").match(/(\d+)/);
  return m ? Number(m[1]) : 0;
}

/** Official 2027 season date (Week 1 = January 4), even if demo play has shifted opens_at. */
const SEASON_START_UTC = Date.UTC(2027, 0, 4);

function officialWeekDate(week) {
  const n = weekNumber(week);
  if (!n) return null;
  return new Date(SEASON_START_UTC + (n - 1) * 7 * 24 * 60 * 60 * 1000);
}

function formatSeasonDate(week) {
  const d = officialWeekDate(week);
  if (!d) return "";
  return new Intl.DateTimeFormat("en-US", {
    timeZone: "UTC",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(d);
}

function weekIsOpened(week, now = new Date()) {
  if (!week?.opensAt) return false;
  const t = new Date(week.opensAt);
  return Number.isFinite(t.getTime()) && t <= now;
}

function weekBreakdown(rows, weeks) {
  if (!weeks.length || !rows.length) return "";
  const s = state.data?.settings || {};
  const dropStart = s.dropStartWeek ?? 8;
  const drops = s.drops ?? 3;
  const now = new Date(state.data?.serverTime || Date.now());
  return `
    <div class="panel">
      <h2>Week by week</h2>
      <p class="muted">Numbers are FedEx-style points. Struck-through weeks are dropped. A dash is a missed or incomplete week (0 points). Blank cells are weeks that have not opened yet.</p>
      <p class="drops-note">Every week counts until week ${dropStart}, so early standings show every result — after week 3, a team with two wins is ahead of a team with one win and two misses, not tied. From week ${dropStart} on, each team’s ${drops} lowest weeks drop. Any week can be dropped, including a missed week 1 and The Masters. A missed week is worth 0.</p>
      <div class="table-wrap">
        <table class="sheet week-by-week">
          <thead>
            <tr>
              <th>Team</th>
              ${weeks.map((w) => {
                const n = weekNumber(w);
                const marks = [];
                if (w.isMasters) marks.push("Masters");
                if (n === dropStart) marks.push("Drops start");
                const sub = marks.length ? `<br><span class="muted">${marks.join(" · ")}</span>` : "";
                return `<th class="num${n === dropStart ? " drop-start" : ""}">${esc(w.label)}${sub}</th>`;
              }).join("")}
            </tr>
          </thead>
          <tbody>
            ${rows.map((team) => {
              const byId = Object.fromEntries((team.weekly || []).map((w) => [w.weekId, w]));
              const cells = weeks.map((w) => {
                const cell = byId[w.id];
                const opened = weekIsOpened(w, now);
                if (!opened && !cell) return `<td class="num"></td>`;
                if (!cell || cell.missed) return `<td class="num">—</td>`;
                return `<td class="num ${cell.dropped ? "dropped" : ""}">${esc(formatPoints(cell.points))}</td>`;
              }).join("");
              return `<tr><td>${esc(team.name)}</td>${cells}</tr>`;
            }).join("")}
          </tbody>
        </table>
      </div>
    </div>
  `;
}

function scheduleCardPhoto(week) {
  if (week.photo) {
    return `<figure class="course-photo"><img src="${esc(week.photo)}" alt="${esc(week.courseName)}" width="1400" height="875" /></figure>`;
  }
  return `<div class="course-photo placeholder" role="img" aria-label="${esc(week.courseName)}">
    <span class="kicker">${esc(week.label)}</span>
    <strong>${esc(week.courseName)}</strong>
    <span>${esc(week.location || "")}</span>
  </div>`;
}

function scheduleScorecard(week) {
  const holes = week.nine || [];
  if (!holes.length) return "";
  const hasYards = holes.some((h) => h.yards != null);
  return `
    <div class="table-wrap schedule-card-table">
      <table class="sheet">
        <thead>
          <tr>
            <th>Hole</th>
            ${holes.map((h) => `<th class="num">${h.number ?? ""}</th>`).join("")}
            <th class="num">Tot</th>
          </tr>
        </thead>
        <tbody>
          ${hasYards ? `<tr><td>Yards</td>${holes.map((h) => `<td class="num">${h.yards ?? "—"}</td>`).join("")}<td class="num">${week.teeYards ?? "—"}</td></tr>` : ""}
          <tr><td>Par</td>${holes.map((h) => `<td class="num">${h.par ?? ""}</td>`).join("")}<td class="num">${week.par ?? ""}</td></tr>
          <tr><td>SI</td>${holes.map((h) => `<td class="num">${h.si ?? ""}</td>`).join("")}<td></td></tr>
        </tbody>
      </table>
    </div>`;
}

function renderSchedule() {
  const d = state.data;
  const weeks = d?.weeks || [];
  app.innerHTML = `
    <p class="kicker">Season schedule</p>
    <h1>Courses</h1>
    <p class="lede">Fourteen weeks, starting January 4, 2027. Each week is a nine except the final week, <strong>The Masters</strong> at Pebble Beach, which is a full 18. Tees default to a mid-length men’s set around 6,200–6,600 yards. The commissioner can change the tees, or any hole’s par and stroke index, if Trackman differs from the published card.</p>
    ${alerts()}
    ${weeks.length ? `<div class="schedule-grid">${weeks.map(scheduleWeekCard).join("")}</div>`
      : `<div class="panel"><p>The commissioner has not published a schedule yet.</p></div>`}
  `;
}

function scheduleWeekCard(w) {
  const when = formatSeasonDate(w);
  return `
    <article class="panel schedule-card">
      ${scheduleCardPhoto(w)}
      <p class="kicker">${esc(w.label)}${w.isMasters ? " · The Masters" : ""}</p>
      <h2>${esc(w.courseName)}</h2>
      <p class="muted schedule-date" style="margin-top:0">${when ? `${esc(when)} · ` : ""}${esc(w.location || "")}${w.location ? " · " : ""}${sideLabel(w.side)} · Par ${w.par}${w.isMasters ? " · double points" : ""}</p>
      <p>${statusPill(w.status)}</p>
      <p><strong>${teeBlurb(w) || "Tees to be set"}</strong></p>
      ${scheduleScorecard(w)}
    </article>`;
}

function renderWeek() {
  const d = state.data;
  const weeks = d.weeks || [];
  const week = currentWeek();
  state.weekId = week?.id || null;
  const isAdmin = state.user?.role === "commissioner";
  const myTeamId = state.user?.teamId;
  const myCard = week?.field?.find((c) => c.teamId === myTeamId);
  const hasSubmission = Boolean(myCard?.submittedAt);
  const editInfo = scoreEditStatus(myCard, week?.status);
  const maySubmit = Boolean(state.user && week && (isAdmin || (week.status?.open && state.user.teamId)));
  const canEdit = Boolean(maySubmit && (isAdmin || !hasSubmission || editInfo.canEdit));
  const showForm = Boolean(canEdit && (!hasSubmission || state.editingWeekId === week?.id));
  app.innerHTML = `
    <p class="kicker">Weekly scorecards</p>
    <h1>${week ? esc(week.label) : "This week"}</h1>
    <p class="lede">${week ? `${esc(week.courseName)}${week.location ? `, ${esc(week.location)}` : ""} · ${sideLabel(week.side)} · Par ${week.par}${teeBlurb(week) ? ` · ${teeBlurb(week)}` : ""}${week.isMasters ? " · <strong>The Masters — double points</strong>" : ""} · Enter scores within two weeks of the week opening.` : "The commissioner has not opened a week yet."}</p>
    ${alerts()}
    <div class="week-tabs">
      ${weeks.map((w) => `<button data-week="${w.id}" class="${w.id === week?.id ? "active" : ""}">${esc(w.label)}</button>`).join("") || `<span class="muted">No weeks yet.</span>`}
    </div>
    ${week ? `<div class="panel"><div class="row" style="align-items:center;justify-content:space-between">
      <div>${statusPill(week.status)} <span class="muted">Entry window closes ${esc(formatWhen(week.status?.deadline, d.settings.timezone))}.</span></div>
    </div></div>` : ""}
    ${showForm ? renderEntryForm(week, myCard, editInfo, isAdmin) : ""}
    ${week && state.user && hasSubmission && !showForm ? renderSubmittedCard(week, myCard, { canEdit, editInfo, isAdmin }) : ""}
    ${!state.user && week ? `<div class="notice">Sign in to enter your team’s scores while the window is open. Standings stay public.</div>` : ""}
    ${week ? renderField(week) : ""}
  `;
  app.querySelectorAll("[data-week]").forEach((btn) => {
    btn.onclick = () => { state.weekId = btn.dataset.week; state.editingWeekId = null; go(`week/${btn.dataset.week}`); };
  });
  bindEntryForm(week, myCard);
  const editBtn = document.getElementById("edit-scores");
  if (editBtn) editBtn.onclick = () => { state.editingWeekId = week.id; render(); };
  const cancelEdit = document.getElementById("cancel-edit-scores");
  if (cancelEdit) cancelEdit.onclick = () => { state.editingWeekId = null; render(); };
}

function scoreLockNote(editInfo, isAdmin) {
  const tz = state.data?.settings?.timezone;
  if (editInfo?.editableUntil && (editInfo.canEdit || isAdmin)) {
    return `<p class="score-lock-note">You can edit this score until <strong>${esc(formatWhenTime(editInfo.editableUntil, tz))}</strong>. After that it locks and only the commissioner can change it.</p>`;
  }
  if (isAdmin) {
    return `<p class="score-lock-note">This scorecard is locked for players. You can still edit it as commissioner.</p>`;
  }
  if (editInfo?.reason === "week-locked") {
    return `<p class="score-lock-note"><span class="pill locked">Locked</span> The entry window is closed. Only the commissioner can change this score.</p>`;
  }
  return `<p class="score-lock-note"><span class="pill locked">Locked</span> The 24-hour edit window has ended. Only the commissioner can change this score.</p>`;
}

function renderSubmittedCard(week, card, { canEdit, editInfo, isAdmin }) {
  return `
    <div class="panel" id="entry-panel">
      <h2>${esc(card.teamName || "Your team")} scorecard</h2>
      ${scoreTable(week, card, false)}
      ${scoreLockNote(editInfo, isAdmin)}
      ${canEdit ? `<div class="actions"><button class="btn" id="edit-scores">Edit scorecard</button></div>` : ""}
    </div>
  `;
}

function renderEntryForm(week, card, editInfo, isAdmin) {
  const team = card || { players: [], result: { holes: week.nine.map((h) => ({ par: h.par, si: h.si })) } };
  const players = (team.players && team.players.length ? team.players : (state.user?.team?.players || [])).slice(0, 2);
  if (!players.length && state.user?.role !== "commissioner") {
    return `<div class="panel"><p>Join or create a two-person team before entering scores.</p></div>`;
  }
  const hasSubmission = Boolean(card?.submittedAt);
  return `
    <div class="panel" id="entry-panel">
      <h2>Enter ${esc(team.teamName || state.user?.team?.name || "your team")} scores</h2>
      <p class="muted">Gross strokes per hole${week.teeName ? ` from the <strong>${esc(week.teeName)}</strong> tees` : ""}${week.teeYards ? ` (${formatYards(week.teeYards)})` : ""}. Net applies your playing handicap (${players.map((p) => `${esc(p.name)} ${p.playing ?? ""}`).join(", ")})${ (week.nine||[]).length >= 18 ? ", which is doubled for this 18-hole week" : ""}. Team score is the lower of the two partners on each hole. Par and stroke index are shown on each hole; the commissioner can correct them if Trackman differs.</p>
      ${scoreTable(week, team, true)}
      ${hasSubmission ? scoreLockNote(editInfo, isAdmin) : ""}
      <div class="actions">
        <button class="btn" id="save-scores"${state.busy ? " disabled" : ""}>Save scorecard</button>
        ${hasSubmission ? `<button type="button" class="btn secondary" id="cancel-edit-scores">Cancel</button>` : ""}
      </div>
    </div>
  `;
}

function weekPlayingHcp(player, holeCount) {
  if (!player) return 0;
  // Use the 9-hole index when we have it, then apply the 18-hole doubling.
  // Do not pass an already-doubled playing handicap back through playingHandicap.
  if (player.handicap != null && Number.isFinite(Number(player.handicap))) {
    return playingHandicap(Number(player.handicap), holeCount);
  }
  if (player.playing != null && Number.isFinite(Number(player.playing))) {
    return Number(player.playing);
  }
  return 0;
}

function playerTone(player, slot) {
  if (!player) return "";
  return `<span class="player-tone player-p${slot}">${esc(player.name)}</span>`;
}

function strokeLegend(p1, p2) {
  const names = [p1, p2].filter(Boolean).map((p, i) => playerTone(p, i + 1));
  if (!names.length) return "";
  return `<p class="stroke-legend">Asterisks next to par are handicap strokes (* one, ** two): ${names.join(" · ")}.</p>`;
}

function strokeSlot(player, slot, week, hole) {
  const all = week.nine || [];
  const sis = all.map((h) => h.si);
  let stars = "";
  let label = "";
  if (player) {
    const n = strokesOnHole(weekPlayingHcp(player, all.length), hole.si, sis);
    if (Number.isFinite(n) && n > 0) {
      stars = "*".repeat(Math.min(Math.round(n), 4));
      label = n === 1 ? `${player.name}: 1 stroke` : `${player.name}: ${n} strokes`;
    }
  }
  const tip = label ? ` title="${esc(label)}" aria-label="${esc(label)}"` : ` aria-hidden="true"`;
  return `<span class="stroke-slot stroke-p${slot}"${tip}>${stars}</span>`;
}

function parStrokeCell(week, hole, p1, p2) {
  return `<div class="hole-c par-cell"><span class="par-stack">${strokeSlot(p1, 1, week, hole)}<span class="par-num">${hole.par ?? ""}</span>${strokeSlot(p2, 2, week, hole)}</span></div>`;
}

function scoreTable(week, card, editable) {
  const holes = week.nine || [];
  const p1 = card.players?.[0];
  const p2 = card.players?.[1];
  const tables = holes.length === 18
    ? scoreTableBlock(week, card, editable, holes.slice(0, 9), 0, "Front 9")
      + scoreTableBlock(week, card, editable, holes.slice(9, 18), 9, "Back 9")
    : scoreTableBlock(week, card, editable, holes, 0, null);
  return `${tables}${strokeLegend(p1, p2)}`;
}

function scoreTableBlock(week, card, editable, holes, offset, heading) {
  const p1 = card.players?.[0];
  const p2 = card.players?.[1];
  const res = card.result || { holes: (week.nine || []).map(() => ({})) };
  const cell = (player, i) => {
    if (!player) return `<div class="hole-c"></div>`;
    const val = player.holes?.[i] ?? "";
    if (!editable) return `<div class="hole-c">${val === "" || val == null ? "—" : esc(val)}</div>`;
    return `<div class="hole-c"><input type="text" inputmode="numeric" pattern="[0-9]*" autocomplete="off" data-player="${player.id}" data-hole="${i}" value="${esc(val)}" /></div>`;
  };
  const sliceRes = (res.holes || []).slice(offset, offset + holes.length);
  const hasYards = holes.some((h) => h.yards != null);
  const nineYards = holes.reduce((s, h) => s + (Number(h.yards) || 0), 0) || null;
  const ninePar = holes.reduce((s, h) => s + (Number(h.par) || 0), 0);
  const ends = heading ? 1 : 2;
  const endHeads = heading
    ? `<div class="score-end-c" role="columnheader">Total</div>`
    : `<div class="score-end-c" role="columnheader">Total</div><div class="score-end-c" role="columnheader">To par</div>`;
  const endPad = heading ? `<div class="score-end-c"></div>` : `<div class="score-end-c"></div><div class="score-end-c"></div>`;
  const endTotal = (value) => heading
    ? `<div class="score-end-c">${value}</div>`
    : `<div class="score-end-c">${value}</div><div class="score-end-c"></div>`;
  return `
    ${heading ? `<h3 class="score-nine-h">${esc(heading)}</h3>` : ""}
    <div class="score-grid">
      <div class="score-sheet" role="table" style="--holes:${holes.length};--ends:${ends}">
        <div class="score-row" role="row">
          <div class="score-label-c" role="columnheader"></div>
          ${holes.map((h) => `<div class="hole-h" role="columnheader">${h.number ?? ""}</div>`).join("")}
          ${endHeads}
        </div>
        ${hasYards ? `<div class="score-row meta-row" role="row"><div class="score-label-c">Yards</div>${holes.map((h) => `<div class="hole-c">${h.yards ?? "—"}</div>`).join("")}${endTotal(nineYards ?? "—")}</div>` : ""}
        <div class="score-row meta-row" role="row"><div class="score-label-c">Par</div>${holes.map((h) => parStrokeCell(week, h, p1, p2)).join("")}${endTotal(ninePar)}</div>
        <div class="score-row meta-row" role="row"><div class="score-label-c">SI</div>${holes.map((h) => `<div class="hole-c">${h.si ?? ""}</div>`).join("")}${endPad}</div>
        ${p1 ? `<div class="score-row" role="row"><div class="score-label-c">${playerTone(p1, 1)}<span class="muted player-hcp">Hcp ${p1.playing ?? p1.handicap ?? ""}</span></div>${holes.map((_, i) => cell(p1, offset + i)).join("")}${endPad}</div>` : ""}
        ${p2 ? `<div class="score-row" role="row"><div class="score-label-c">${playerTone(p2, 2)}<span class="muted player-hcp">Hcp ${p2.playing ?? p2.handicap ?? ""}</span></div>${holes.map((_, i) => cell(p2, offset + i)).join("")}${endPad}</div>` : ""}
        <div class="score-row team-row" role="row"><div class="score-label-c">Team gross</div>${sliceRes.map((h) => `<div class="hole-c">${h.teamGross ?? "—"}</div>`).join("")}${heading ? `<div class="score-end-c">—</div>` : `<div class="score-end-c">${card.result?.teamGross ?? "—"}</div><div class="score-end-c ${parClass(card.result?.grossToPar)}">${esc(formatToPar(card.result?.grossToPar))}</div>`}</div>
        <div class="score-row team-row" role="row"><div class="score-label-c">Team net</div>${sliceRes.map((h) => `<div class="hole-c">${h.teamNet ?? "—"}</div>`).join("")}${heading ? `<div class="score-end-c">—</div>` : `<div class="score-end-c">${card.result?.teamNet ?? "—"}</div><div class="score-end-c ${parClass(card.result?.netToPar)}">${esc(formatToPar(card.result?.netToPar))}</div>`}</div>
      </div>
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
      state.editingWeekId = null;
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
      ${[...cards].filter((c) => !c.missed).sort((a, b) => (a.place ?? 999) - (b.place ?? 999) || String(a.teamName||"").localeCompare(String(b.teamName||""))).map((c) => `
        <details class="posted-card">
          <summary>${esc(c.teamName)} scorecard</summary>
          ${scoreTable(week, c, false)}
        </details>
      `).join("")}
    </div>
  `;
}


function renderCredits() {
  const weeks = state.data?.weeks || [];
  const seen = new Set();
  const courses = [];
  for (const w of weeks) {
    const key = w.courseId || w.slug || w.courseName;
    if (!key || seen.has(key)) continue;
    seen.add(key);
    courses.push(w);
  }
  const photoRows = courses.map((w) => {
    const c = w.photoCredit || {};
    const parts = [c.author, c.source, c.license].filter(Boolean).map((x) => esc(x));
    const link = c.page ? `<a href="${esc(c.page)}" target="_blank" rel="noopener noreferrer">${esc(c.page)}</a>` : "";
    const note = c.note ? `<div class="muted">${esc(c.note)}</div>` : "";
    return `<li><strong>${esc(w.courseName)}</strong>${parts.length ? ` — ${parts.join(" · ")}` : ""}${link ? `<div>${link}</div>` : ""}${note}</li>`;
  }).join("");
  const cardRows = courses.map((w) => {
    const sources = (w.sources || []).map((s) => {
      const label = esc(s.label || s.url || "Source");
      return s.url ? `<a href="${esc(s.url)}" target="_blank" rel="noopener noreferrer">${label}</a>` : label;
    }).join(" · ");
    const note = w.verificationNote ? `<div class="muted">${esc(w.verificationNote)}</div>` : "";
    return `<li><strong>${esc(w.courseName)}</strong>${sources ? ` — ${sources}` : " — no public source listed"}${note}</li>`;
  }).join("");
  app.innerHTML = `
    <p class="kicker">Sources</p>
    <h1>Credits</h1>
    <p class="lede">Photo and scorecard sources for the 2027 schedule. Course cards on the site do not carry these links.</p>
    ${alerts()}
    <div class="panel">
      <h2>Photos</h2>
      <ul class="credits-list">${photoRows || "<li>No course photos are on file.</li>"}</ul>
    </div>
    <div class="panel">
      <h2>Scorecards</h2>
      <ul class="credits-list">${cardRows || "<li>No scorecard sources are on file.</li>"}</ul>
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
      <p>Each partner plays their own ball over <strong>9 holes</strong> most weeks. The team score on a hole is the <strong>lower of the two scores</strong>. We post both <strong>gross</strong> (as played) and <strong>net</strong> (after handicap strokes). Weekly finishes, and the points that go with them, are based on net score.</p>
    </div>
    <div class="panel how-block">
      <h2>Courses, tees, and scorecards</h2>
      <p>The Schedule tab lists every week’s course, the nine (or 18) being played, and the published <strong>par and stroke index</strong> for each hole. Those figures come from official club scorecards where we could confirm them, or from other published cards with a note if anything still needs a check on Trackman. Real pars are used, so a nine is not always par 36.</p>
      <p>Each week has a <strong>tee set</strong> — name, yardage, and course/slope rating when published. Until the commissioner picks otherwise, the league defaults to a mid-length men’s set around <strong>6,200–6,600 yards</strong>, usually the white or blue tees. The week’s tees and yardages appear on the Schedule tab and on score entry.</p>
      <p>If Trackman’s card differs from the published one, the commissioner can edit any hole’s par or stroke index, and can change the tee set, for that week. Stroke allocation and par follow the saved card.</p>
    </div>
    <div class="panel how-block">
      <h2>Handicaps</h2>
      <p>All handicaps in this league are <strong>9-hole handicaps</strong>. If you keep an 18-hole handicap, enter half of that number. Only provide a handicap if you keep it regularly through a league, GHIN, 18Birdies, or a similar app.</p>
      <p>Everyone plays off <strong>${pct}%</strong> of their 9-hole handicap. Playing handicap is that result rounded to the nearest stroke. Strokes fall on the hardest holes of the nine (or 18) being played, using that card’s stroke index. If the playing handicap is more than the number of holes, the hardest holes get a second stroke.</p>
      <p>The handicap you enter at sign-up (or the one built from your recent 9-hole scores) is treated as <strong>${minRounds} starting rounds</strong> in the calculation. Each nine you post in the league replaces one of those starting rounds, oldest first. After ${minRounds} league nines, the handicap is based only on league play. In every case we take the average of your <strong>best ${best} differentials</strong> from the most recent <strong>${recent}</strong> rounds in that mix, then apply ${pct}%. A differential is strokes minus par for that nine. When you enter recent scores at sign-up, each score is assumed to be a <strong>par 36 nine</strong>.</p>
      <p>The commissioner can override any player’s 9-hole handicap. The ${pct}% allowance still applies to an override.</p>
    </div>
    <div class="panel how-block">
      <h2>The Masters (18 holes)</h2>
      <p>The final week is <strong>The Masters at Pebble Beach</strong>: a full <strong>18 holes</strong>, par 72, and <strong>double points</strong> (1,000 for the win). After the ${pct}% allowance, the 9-hole playing handicap is <strong>doubled</strong> so you receive twice as many strokes over 18 holes. The posted 18-hole card counts as <strong>two 9-hole differentials</strong> (front nine and back nine) in the handicap.</p>
    </div>
    <div class="panel how-block">
      <h2>Score entry window</h2>
      <p>When the commissioner opens a week, teams have <strong>${entry} days</strong> (two weeks, by default) to post that week’s scorecard. After you post, you can fix a mistake for <strong>24 hours</strong> from the first submission; later edits do not extend that window. After 24 hours the card locks, even if the two-week entry window is still open. The commissioner can still edit, unlock, or lock a week.</p>
    </div>
    <div class="panel how-block">
      <h2>Season points</h2>
      <p>Standings follow a <strong>FedEx Cup-style</strong> points table. Every week uses the same official PGA Tour regular-event distribution: <strong>500 points for first</strong>, 300 for second, 190 for third, and so on down the field. Teams that tie a finish <strong>split the points</strong> for the tied places (for example, a two-way tie for first shares 500 and 300, so each team gets 400). A missed or incomplete week is worth <strong>0 points</strong>.</p>
      <p>The final week is <strong>The Masters</strong> and pays <strong>double</strong> (1,000 for the win). The commissioner marks that week on the schedule.</p>
    </div>
    <div class="panel how-block">
      <h2>Dropped weeks</h2>
      <p>Drops are delayed until week <strong>${dropStart}</strong> so that early standings reflect every week played. After week 3, a team with two wins (1,000 points) is ahead of a team with one win and two missed weeks (500 points) — they are not tied.</p>
      <p>From week ${dropStart} onward, each team’s <strong>${drops} lowest-point weeks are dropped</strong>. Any week can be one of those drops, including a missed week 1 and The Masters. A missed week is worth <strong>0 points</strong>. If a team misses more weeks than they can drop, the leftover misses stay in the total as 0 points.</p>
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

/** Mirrors the database rule: 3-24 characters, starts with a letter, letters/numbers/hyphen/underscore. */
function usernameSignupProblem(username) {
  const u = String(username || "").trim();
  if (!u) return "Choose a username.";
  if (!/^[a-zA-Z][a-zA-Z0-9_-]{2,23}$/.test(u)) {
    return "Choose a username of 3 to 24 characters, starting with a letter. Letters, numbers, hyphens, and underscores only.";
  }
  return "";
}

async function submitAuth(signup) {
  try {
    const username = document.getElementById("f-username").value.trim();
    const password = document.getElementById("f-password")?.value || "";
    if (signup) {
      const usernameProblem = usernameSignupProblem(username);
      if (usernameProblem) throw new Error(usernameProblem);
      if (password.length < 8) throw new Error("Password must be at least 8 characters.");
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
    <p class="lede">Open weeks, fix a week’s tees or hole handicapping if Trackman differs, manage teams and handicaps, and override locked scorecards. Demo data can be removed in one click.</p>
    ${alerts()}
    <div class="admin-tabs">
      ${["weeks","teams","players","settings"].map((t) => `<button data-tab="${t}" class="${tab===t?"active":""}">${t}</button>`).join("")}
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
        <h2>Demo data</h2>
        <p class="muted">Made-up teams and scorecards are labeled “Demo” so you can preview standings and score entry. They do not include real player accounts. Remove them before the real season starts. Official courses and week dates are left in place.</p>
        <button class="btn danger" id="wipe-example">Remove demo data</button>
      </div>
    `;
  }
  if (tab === "weeks") {
    const courses = (state.data?.courses || a.courses || []);
    const weeks = (state.data?.weeks || a.weeks || []);
    return `
      <div class="panel">
        <h2>Open a week</h2>
        <div class="grid-2">
          <div class="field"><label>Label</label><input id="w-label" placeholder="Week 1" /></div>
          <div class="field"><label>Opens (date)</label><input id="w-open" placeholder="2027-01-04" /></div>
          <div class="field"><label>Course</label>
            <select id="w-course">${courses.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("")}</select>
          </div>
          <div class="field"><label>Holes</label>
            <select id="w-side">
              <option value="nine">9-hole course / first 9</option>
              <option value="front">Front 9</option>
              <option value="back">Back 9</option>
              <option value="18">Full 18</option>
            </select>
          </div>
          <div class="field"><label>Tees</label>
            <select id="w-new-tee"></select>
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
      ${weeks.map((w) => weekEditorPanel(w, courses)).join("")}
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
              <td>${esc(t.name)} ${demoPill(t)}</td>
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
              <td>${esc(p.name)} ${p.role === "commissioner" ? `<span class="pill">Admin</span>` : ""}${demoPill(p)}</td>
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

function weekEditorPanel(w, courses) {
  const course = courses.find((c) => c.id === (w.courseId || w.course_id)) || {};
  const tees = course.tees || [];
  const teeName = w.teeName || course.defaultTee || "";
  const holes = w.nine || [];
  return `
    <div class="panel week-editor" data-week-editor="${w.id}">
      <h3>${esc(w.label)} · ${esc(w.courseName || w.course_name || course.name || "")} · ${sideLabel(w.side)} ${w.isMasters || w.is_masters ? `<span class="pill">Masters</span>` : ""}${demoPill(w)}</h3>
      <p>Opens ${esc(formatWhen(w.opensAt || w.opens_at))} ${statusPill(w.status)} · Par ${w.par ?? ""} · ${teeBlurb(w) || "No tee selected"}</p>
      ${w.verificationNote ? `<p class="muted">${esc(w.verificationNote)}</p>` : ""}
      <div class="row" style="align-items:flex-end">
        <div class="field">
          <label>Tees for this week</label>
          <select data-week-tee="${w.id}">
            ${tees.map((t) => `<option value="${esc(t.name)}" ${t.name === teeName ? "selected" : ""}>${esc(t.name)}${t.total ? ` · ${Number(t.total).toLocaleString("en-US")} yards` : ""}</option>`).join("") || `<option value="">No tee sets on file</option>`}
          </select>
        </div>
      </div>
      <div class="hole-editor" style="margin-top:12px">
        <table>
          <thead>
            <tr><th></th>${holes.map((h) => `<th>H${h.number ?? ""}</th>`).join("")}</tr>
          </thead>
          <tbody>
            <tr><td>Yards</td>${holes.map((h) => `<td class="num muted">${h.yards ?? "—"}</td>`).join("")}</tr>
            <tr><td>Par</td>${holes.map((h, i) => `<td><input data-par="${i}" data-hole-no="${h.number ?? i+1}" value="${h.par ?? ""}" /></td>`).join("")}</tr>
            <tr><td>SI</td>${holes.map((h, i) => `<td><input data-si="${i}" data-hole-no="${h.number ?? i+1}" value="${h.si ?? ""}" /></td>`).join("")}</tr>
          </tbody>
        </table>
      </div>
      <div class="actions">
        <button class="btn" data-save-card="${w.id}">Save tees and scorecard</button>
        <button class="btn secondary" data-lock="${w.id}" data-mode="locked">Lock now</button>
        <button class="btn secondary" data-lock="${w.id}" data-mode="open">Keep open</button>
        <button class="btn secondary" data-lock="${w.id}" data-mode="">Follow window</button>
        <button class="btn secondary" data-masters="${w.id}" data-on="${w.isMasters || w.is_masters ? "0" : "1"}">${w.isMasters || w.is_masters ? "Make regular week" : "Mark as The Masters"}</button>
      </div>
    </div>
  `;
}

function readWeekOverrides(root, week, courses) {
  const course = courses.find((c) => c.id === week.courseId) || {};
  const base = (course.holes || []).map((h, i) => ({ number: h.number || i + 1, par: h.par, si: h.si }));
  const overrides = {};
  root.querySelectorAll("input[data-par]").forEach((inp) => {
    const holeNo = Number(inp.dataset.holeNo);
    const orig = base.find((h) => h.number === holeNo) || (week.nine || [])[Number(inp.dataset.par)] || {};
    const par = Number(inp.value);
    const siInp = root.querySelector(`input[data-si][data-hole-no="${holeNo}"]`);
    const si = Number(siInp?.value);
    const changed = (Number.isFinite(par) && par !== Number(orig.par)) || (Number.isFinite(si) && si !== Number(orig.si));
    if (changed) overrides[holeNo] = { par, si };
  });
  return Object.keys(overrides).length ? overrides : null;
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
    if (!confirm("Remove all demo teams, players, and their scorecards? Official courses and the season schedule will stay.")) return;
    await api.removeExampleData();
  });
  const courseSel = document.getElementById("w-course");
  const newTee = document.getElementById("w-new-tee");
  const fillNewTee = () => {
    if (!courseSel || !newTee) return;
    const courses = state.data?.courses || a.courses || [];
    const c = courses.find((x) => x.id === courseSel.value);
    const tees = c?.tees || [];
    newTee.innerHTML = tees.map((t) => `<option value="${esc(t.name)}" ${t.name === c.defaultTee ? "selected" : ""}>${esc(t.name)}${t.total ? ` · ${Number(t.total).toLocaleString("en-US")} yd` : ""}</option>`).join("") || `<option value="">Default</option>`;
  };
  if (courseSel) {
    courseSel.onchange = fillNewTee;
    fillNewTee();
  }
  bind("add-week", () => api.createWeek({
    label: document.getElementById("w-label").value.trim(),
    opensAt: document.getElementById("w-open").value.trim(),
    courseId: document.getElementById("w-course").value,
    side: document.getElementById("w-side").value,
    teeName: document.getElementById("w-new-tee")?.value || null,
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
  app.querySelectorAll("[data-save-card]").forEach((b) => {
    b.onclick = async () => {
      const id = b.dataset.saveCard;
      const panel = app.querySelector(`[data-week-editor="${id}"]`);
      const weeks = state.data?.weeks || a.weeks || [];
      const week = weeks.find((w) => w.id === id);
      try {
        await api.updateWeek(id, {
          teeName: panel?.querySelector(`[data-week-tee="${id}"]`)?.value || null,
          holeOverrides: readWeekOverrides(panel, week || {}, state.data?.courses || a.courses || []),
        });
        await refresh(); flash("ok", "Tee and scorecard saved. Stroke allocation and par will use this card."); render();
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
  if (state.view === "schedule") return renderSchedule();
  if (state.view === "credits") return renderCredits();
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
