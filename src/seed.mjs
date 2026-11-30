import fs from "node:fs";
import path from "node:path";
import { hashSecret, randomPassword, newId } from "./auth.mjs";
import { createCourse, createTeam, createUser, createWeek, setSettings, setUserTeam, upsertScore } from "./db.mjs";

const EXAMPLE_PASSWORD = "example-only";

function defaultEighteen() {
  const pars = [4, 5, 4, 3, 4, 4, 5, 3, 4, 4, 3, 5, 4, 4, 3, 4, 5, 4];
  const si = [7, 3, 13, 17, 1, 11, 5, 15, 9, 8, 16, 2, 12, 10, 18, 6, 4, 14];
  return pars.map((par, i) => ({ par, si: si[i] }));
}

function defaultNine() {
  const pars = [4, 3, 5, 4, 4, 3, 4, 4, 5];
  const si = [3, 7, 1, 5, 9, 8, 4, 6, 2];
  return pars.map((par, i) => ({ par, si: si[i] }));
}

export async function ensureCommissioner(db, secretsDir) {
  const existing = db.prepare("SELECT * FROM users WHERE role = 'commissioner' AND is_example = 0").get();
  if (existing) return { created: false, email: existing.email, file: null };
  fs.mkdirSync(secretsDir, { recursive: true });
  const file = path.join(secretsDir, "commissioner-login.txt");
  const email = "commissioner@wintersim.league";
  let password;
  if (fs.existsSync(file)) {
    const text = fs.readFileSync(file, "utf8");
    password = (text.match(/^password:\s*(.+)$/m) || [])[1]?.trim();
  }
  if (!password) password = randomPassword(10);
  const user = createUser(db, {
    email,
    password_hash: await hashSecret(password),
    name: "Commissioner",
    role: "commissioner",
    is_example: 0,
  });
  const body = [
    "# Commissioner login for Winter Sim League",
    "# Keep this file private. Do not commit it or share it in chat.",
    "# Change this password after first sign-in from the Admin page.",
    `email: ${email}`,
    `password: ${password}`,
    `user_id: ${user.id}`,
    "",
  ].join("\n");
  fs.writeFileSync(file, body, { mode: 0o600 });
  try {
    fs.chmodSync(file, 0o600);
  } catch {}
  return { created: true, email, file };
}

export async function seedExampleData(db, { force = false } = {}) {
  const already = db.prepare("SELECT id FROM teams WHERE is_example = 1").get();
  if (already && !force) return { seeded: false };
  const hash = await hashSecret(EXAMPLE_PASSWORD);

  const lakeside = createCourse(db, {
    name: "Example: Lakeside (9-hole sim)",
    holes: defaultNine(),
    isExample: true,
  });
  const ridge = createCourse(db, {
    name: "Example: Ridge Creek (18-hole sim)",
    holes: defaultEighteen(),
    isExample: true,
  });

  const roster = [
    { team: "Example: Fairway Friends", a: ["Alex Rivera", "alex.example@example.invalid", 7], b: ["Blair Chen", "blair.example@example.invalid", 11] },
    { team: "Example: Pin Seekers", a: ["Casey Brooks", "casey.example@example.invalid", 4], b: ["Drew Patel", "drew.example@example.invalid", 9] },
    { team: "Example: Mulligan & Co.", a: ["Emery Walsh", "emery.example@example.invalid", 14], b: ["Fin Jones", "fin.example@example.invalid", 8] },
  ];

  const teams = [];
  for (const row of roster) {
    const team = createTeam(db, { name: row.team, isExample: true });
    for (const [name, email, hcp] of [row.a, row.b]) {
      const user = createUser(db, {
        email,
        password_hash: hash,
        name,
        role: "player",
        team_id: team.id,
        starting_handicap: hcp,
        is_example: 1,
      });
      setUserTeam(db, user.id, team.id);
    }
    teams.push(db.prepare("SELECT * FROM teams WHERE id = ?").get(team.id));
  }

  // A week that opened recently (still in the 2-week window) and one upcoming.
  const today = new Date();
  const opened = new Date(today.getTime() - 3 * 24 * 60 * 60 * 1000);
  const upcoming = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const week1 = createWeek(db, {
    label: "Example Week 1",
    opensAt: opened.toISOString(),
    courseId: lakeside.id,
    side: "nine",
    isExample: true,
  });
  createWeek(db, {
    label: "Example Week 2",
    opensAt: upcoming.toISOString().slice(0, 10),
    courseId: ridge.id,
    side: "front",
    isExample: true,
  });

  const t1players = db.prepare("SELECT * FROM users WHERE team_id = ? ORDER BY name").all(teams[0].id);
  const t2players = db.prepare("SELECT * FROM users WHERE team_id = ? ORDER BY name").all(teams[1].id);
  upsertScore(db, {
    weekId: week1.id,
    teamId: teams[0].id,
    submittedBy: t1players[0].id,
    payload: {
      players: [
        { id: t1players[0].id, name: t1players[0].name, holes: [4, 3, 5, 5, 4, 3, 4, 5, 5] },
        { id: t1players[1].id, name: t1players[1].name, holes: [5, 4, 6, 4, 5, 4, 5, 4, 6] },
      ],
    },
  });
  upsertScore(db, {
    weekId: week1.id,
    teamId: teams[1].id,
    submittedBy: t2players[0].id,
    payload: {
      players: [
        { id: t2players[0].id, name: t2players[0].name, holes: [4, 3, 5, 4, 4, 3, 4, 4, 5] },
        { id: t2players[1].id, name: t2players[1].name, holes: [5, 3, 6, 4, 5, 3, 5, 4, 6] },
      ],
    },
  });

  setSettings(db, {
    leagueName: "Winter Sim League",
    recentRounds: 5,
    bestCount: 3,
    allowancePercent: 100,
    drops: 3,
    minWeeksCounted: 1,
    entryDays: 14,
    timezone: "America/New_York",
  });

  return { seeded: true, examplePassword: EXAMPLE_PASSWORD };
}
