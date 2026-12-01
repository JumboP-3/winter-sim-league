# GBMO Winter Sim League

A shareable web app for GBMO Winter Sim League: two-person teams, 9-hole net best ball, 80% handicaps, weekly score entry, and FedEx Cup-style season points.

Standings are public from the link. Players sign in with a username and password to post or edit their team’s scores. The commissioner can manage courses, weeks, teams, handicaps, and locked scorecards.

This is a **static frontend** meant to run on **GitHub Pages**, with **Supabase** (free) as the shared database and auth. Nothing here needs GitHub Actions, so it can be pushed with a `gh` login that has `repo` scope only.

Suggested GitHub repo: **`JumboP-3/winter-sim-league`**.

## What the app does

- No cap on teams. Each team has two players. Create a team and share a join code, or join with a code at sign-up.
- Sign-up: name, username, password, team create/join. Players who keep a handicap enter a 9-hole number; others enter recent 9-hole scores assumed at par 36.
- Commissioner sets each week’s course (name, par and stroke index per hole, front or back 9).
- Format: two-person best ball, 9 holes. Team score on a hole is the lower of the two partners. Gross and net are both shown; net is official.
- Scorecards can be entered for 14 days after a week opens, then they lock. The commissioner can override.
- Season standings use the official **PGA Tour regular-event FedEx Cup** points table (500 for a win). Ties split the points for the tied places. Every week uses the same table; the commissioner can mark the final week as **The Masters**, which pays double. A missed week is worth 0 points. Every week counts until week 8; from then on each team’s three lowest weeks drop, including The Masters if that is one of them.
- Handicap: everyone plays off **80%** of a 9-hole handicap. The number provided at sign-up (or derived from recent scores) is treated as 5 starting rounds in the calculation; each posted league nine replaces one of those, oldest first. After 5 league nines it is fully league-based. In every case we average the best 3 of the last 5 differentials in that mix, then apply 80%. Playing handicap is that number rounded to a stroke, allocated on stroke index. The commissioner can change the formula or override a player (80% still applies).
- Branding uses the Yellowtail script (Apache 2.0, license in `docs/fonts/`) and the winter golf-ball mascot in the header logo box. The font and logo ship with the site.

## Run it locally (no Supabase needed)

Requires Node 22+.

```bash
cd winter-sim-league
npm test
npm start
```

Open http://localhost:8787

The first start creates a commissioner account. The username and password are written only to:

`secrets/commissioner-login.txt`

Do not commit that folder or paste the password into chat, email, or the README. Change the password after the first sign-in if you like.

Example teams and weeks are labeled **Example** so you can click around. Sign in as a sample player with password `example-only` (usernames such as `alex` or `blair`). Remove all of that from **Admin → Settings → Remove all example data** before the real season.

## Put it on GitHub and GitHub Pages

The box that built this project is not logged into GitHub. Copy this folder to your Windows machine, then from that copy:

```powershell
cd path\to\winter-sim-league
git status
# If this folder is already a git repo with a first commit, skip init/add/commit.
# If it is not:
git init
git add .
git commit -m "Winter Sim League app"
```

Create the repo and push (public so coworkers can open the Pages link without a GitHub account):

```powershell
gh repo create JumboP-3/winter-sim-league --public --source=. --remote=origin --push
```

If `origin` already exists:

```powershell
git remote add origin https://github.com/JumboP-3/winter-sim-league.git
git push -u origin main
```

If your default branch is `master`, either rename it (`git branch -M main` before pushing) or use `master` in the Pages settings below.

Then on GitHub:

1. Open the repo → **Settings** → **Pages**.
2. **Build and deployment** → **Source**: Deploy from a branch.
3. Branch: `main` (or `master`), folder: `/docs`. Save.

The site will be:

`https://jumbop-3.github.io/winter-sim-league/`

GitHub Pages can cache CSS and JS for several minutes. Before each push, run `npm run stamp` so `docs/index.html` and the ES module imports get a fresh `?v=` query string, and browsers load the new files instead of a cached copy.

It will not store live league data until you connect Supabase (next section). There is no `.github/workflows` folder to push, so you do not need the `workflow` scope on `gh`.

### Custom domain later

After you buy a domain, in the same Pages settings add the domain, and at your registrar point a CNAME (or ALIAS/ANAME at the root) at `jumbop-3.github.io`. You can also add a one-line `docs/CNAME` file with the domain and push. HTTPS is handled by GitHub.

## Connect the shared database (Supabase, free)

GitHub Pages can only host the website files. Sign-in and scores need a free backend. Supabase is set up so this is a short config step (no credit card for the free tier).

1. Create a free project at [https://supabase.com](https://supabase.com).
2. In the project, open **SQL Editor**, paste the entire contents of `supabase/schema.sql`, and run it.
3. **Authentication → Providers → Email**: turn **Confirm email** off. Accounts use usernames in the app (a hidden `@users.invalid` address is stored only so Supabase Auth can keep the session). If confirmation stays on, sign-up will stall.
4. **Project Settings → API**: copy the **Project URL** and the **anon public** key. Never copy or commit the **service_role** key.
5. On your machine, edit `docs/config.js`:

```js
window.LEAGUE_CONFIG = {
  supabaseUrl: "https://YOUR_PROJECT.supabase.co",
  supabaseAnonKey: "YOUR_ANON_KEY",
  apiUrl: "",
};
```

6. Commit and push `docs/config.js`. The anon key is designed to be public; row-level security in `schema.sql` protects writes.
7. Open the GitHub Pages URL, sign up with your username, then in the Supabase SQL editor run `supabase/promote-commissioner.sql` after replacing `YOUR_USERNAME_HERE` with that username. That makes you the commissioner.
8. In the app, open **Admin**: set the league name, add real courses and weeks, and remove any leftover example data if you used the local server.

To reset a player’s password, the commissioner clicks **Reset password** on that player. The next time they sign in with their username, the app asks them to choose a new password and signs them in. While the flag is set, anyone who knows that username can set the new password, so tell the player to sign in promptly.

## League decisions still to make

- Season start date and how many weeks
- Course rotation (and whether each week is the front or back nine)
- Official league name (change it in Admin → Settings)
- Season start date, week count, and courses
- Which week is The Masters (double points)
- A custom domain, when you want one

## Project layout

- `docs/` — GitHub Pages site (HTML, CSS, JS). No build step.
- `src/` and `server.mjs` — local Node + SQLite API used by `npm start` and tests
- `supabase/schema.sql` — hosted database, auth policies, and commissioner tools
- `tests/` — scoring, standings, entry-window, and API tests
- `secrets/` — local commissioner login and session secret (gitignored)

## Tests

```bash
npm test
```

Scoring, best-ball, handicap, dropped-week standings, the two-week entry lock, and the local HTTP API are covered.
