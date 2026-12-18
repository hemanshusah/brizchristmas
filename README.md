# Briz Christmas RSVP

A one-page, festive RSVP site for the Briz Christmas Get-Together (Friday, 18 December 2026), plus a private organiser dashboard.

- **Guests** open `/`, see the animated invitation and reply in under a minute. No sign-in of any kind. The page shows the live headcount only; names stay with the organisers.
- **Organisers** sign in at `/masu` with their email and password to see headcount, food counts, spending ranges, notes, song requests, edit the venue and export CSV.

Stack: Vite + React + TypeScript, Tailwind CSS, Motion for React, Supabase (Postgres, Auth, Realtime), GitHub Pages.

---

## 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com) (pick a region close to Kathmandu, e.g. Mumbai or Singapore).
2. **Run the migrations**, in order: SQL Editor → paste `supabase/migrations/0001_init.sql` → Run, then the same with `supabase/migrations/0002_open_rsvp.sql` `supabase/migrations/0003_games.sql` (games night), `0004_games_reset.sql` (reset button) and `0005_games_codes.sql` (player codes) `0006_games_round_breakdown.sql` (round-by-round points on each player page) `0007_games_pause_scores.sql` (pause instead of hide for the final rounds) and `0008_games_welcome.sql` (personal Christmas cards).
   (Or with the Supabase CLI: `supabase link` then `supabase db push`.)
3. **Seed**: edit `supabase/seed.sql`, replace `organiser@your-company.com` with the real organiser emails (one `insert` row each), then run it in the SQL Editor.
4. **Check the security rules**: run `supabase/tests/rls_checks.sql` in the SQL Editor. Every line should print `PASS …`; it rolls itself back, so it leaves no data behind. It confirms that:
   - guests can reply without signing in, and each browser can only edit its own reply;
   - the public page gets counts only: no names, notes, spending ranges or edit tokens;
   - nobody can write after the deadline or while RSVPs are closed;
   - a signed-in email that is not on the organiser list sees nothing extra.

### How guest replies work (no sign-in)

The guest's browser makes a random secret token and keeps it in localStorage. Replies go through the `submit_rsvp` database function, which stores only a hash of that token, so the same browser can update its reply later. Guests can't read or write the reply tables directly. The public page calls `rsvp_summary()`, which returns counts only, and refreshes it every 20 seconds.

There's no captcha, so someone could send fake replies. Organisers can delete them from the dashboard.

### Organiser accounts (email + password)

Guests never sign in, so **anonymous sign-ins can stay off**. Organisers sign in at `/masu` with an email and password:

1. **Authentication → Sign In / Providers → Email**: on.
2. **Authentication → Users → Add user → Create new user**: enter the organiser's email and password, tick **Auto Confirm User**, then **Create user**. Repeat for each organiser.
3. Make sure the same emails are in `public.organisers` (see the seed step above).

Both are needed: the account proves who you are, the `organisers` list decides who sees the dashboard. Someone with an account whose email isn't on the list sees "You don't have access".

To change a password later: Authentication → Users → the user's `…` menu → **Send password recovery**, or delete and re-create the user. Passwords are never stored in this repo.

### Realtime

The migration adds `rsvps`, `event_settings` and `rsvp_private` to the `supabase_realtime` publication. Nothing else to do. Realtime respects RLS, so only organisers receive reply changes; the public page gets live event changes and polls the headcount.

### Adding or removing organisers later

```sql
insert into public.organisers (email) values ('new.person@your-company.com');
delete from public.organisers where email = 'old.person@your-company.com';
```

---

## 2. Run locally

```bash
npm install
```

```bash
cp .env.example .env
```

Fill in `.env` from Supabase → Project Settings → API (**publishable** key only; never the secret / service-role key), then:

```bash
npm run dev
```

Open <http://localhost:5173> and <http://localhost:5173/masu>.

### Demo mode (no Supabase needed)

```bash
npm run dev:demo
```

Runs against an in-browser store (`src/lib/demoBackend.ts`) seeded with a few guests. Replies sync live between tabs of the same browser. Organiser sign-in accepts `organiser@example.com` with the password `demo`; any other address shows "You don't have access". Demo mode is only compiled in when `VITE_DEMO=true`.

### Previewing page states

In dev builds, add `?now=` (Kathmandu time) to pretend it's another moment:

| URL | State |
| --- | --- |
| `/?now=2026-12-16T09:00` | RSVP closed (after the deadline) |
| `/?now=2026-12-18T15:00` | Party day: countdown reads "Tonight!", map link is the primary button |
| `/?now=2026-12-19T10:00` | After the party: "Thanks for coming" banner and photos link |

Other states: returning guest (reply, then reload; the reply pre-fills from this browser's token), venue revealed (set it on `/masu`), offline (stop your network and reload, or run `npm run dev` with no `.env`).

### Checks

```bash
npm run typecheck
```

```bash
npm run build
```

---

## 3. Deploy to GitHub Pages (optional; the site is on Vercel)

The workflow is manual-only for now. To use it, add the `push` trigger back in `.github/workflows/deploy.yml` (the comment there shows how), then:

1. Push this repo to GitHub.
2. **Settings → Pages → Build and deployment → Source: GitHub Actions.**
3. **Settings → Secrets and variables → Actions → Secrets**: add `VITE_SUPABASE_URL`, `VITE_SUPABASE_PUBLISHABLE_KEY`.
4. Optional **Variables**:
   - `VITE_SITE_URL`: full public URL with trailing slash (used for link previews and share text). Defaults to `https://<owner>.github.io/<repo>/`.
   - `VITE_BASE`: the path the site is served from. Defaults to `/<repo>/`; set to `/` with a custom domain.
5. Push to `main`. `.github/workflows/deploy.yml` builds, copies `index.html` to `404.html` (so `/masu` works on Pages), and deploys.

After the first deploy, paste the live link into WhatsApp to check the preview (title + `public/og-image.png`). WhatsApp caches previews; add `?v=2` to the link to force a refresh.

### Or deploy to Vercel

1. Import the GitHub repo in Vercel. `vercel.json` already sets the build command, the `dist` output folder and the rewrite that makes `/masu` work.
2. **Settings → Environment Variables**: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` (Production and Preview), then redeploy. Without them the site builds but can't load the headcount or save replies (the build log warns about it). If you connected Supabase through Vercel's integration instead, its `NEXT_PUBLIC_SUPABASE_URL` / `NEXT_PUBLIC_SUPABASE_ANON_KEY` variables work too.
3. Leave `VITE_BASE` unset. `VITE_SITE_URL` defaults to the project's production domain; set it only for a custom domain.

---

## Running the games

Games night lives next to the RSVP site and uses the same organiser sign-in.

| Page | Who | What |
| --- | --- | --- |
| `/masu/games` | organisers, on a phone | the console: Setup, Check-in, Run, Tasks, Scores, Cards, Print |
| `/scores` | the TV (full screen, 1920×1080) | current round, teams, live leaderboard, the reveal |
| `/me` | everyone (one QR code on the tables) | tap your name, type the 4-digit code from your card; only that phone then shows your score, rank, team and secret mission |

**Before the party**

1. Run `0003_games.sql`, `0004_games_reset.sql` and `0005_games_codes.sql` (see step 1 above). It seeds the seven games and the 30 hidden tasks.
2. Setup tab: check points (3/2/1, task 2, filmed +4), the 8:20 PM stop and the 7:00–7:45 dinner. Tap **Import from RSVPs**, then **Assign hidden tasks**.
3. Print tab: print the welcome cards (two per A4, each with the player's secret mission and 4-digit code on the fold-over flap) and a backup scoresheet. Make one QR code for the `/me` link shown there.
4. **Cards** tab: give everyone who filled the RSVP a personal Christmas card (their cut-out caricature photo and a welcome message). Add photos (files named after the person match automatically) or import a card pack, then **Print cards (A6)**: four per A4 with cut lines, or one per A6 card. Print at 100% with background graphics on. The card opens by itself the first time each person logs in on `/me` and then stays on their page. Plus-ones and walk-ins don't get one.
5. Open `/scores` on the TV laptop and press F11.

**On the night**

1. **Check-in**: toggle people present as they arrive; add walk-ins. Accept the suggested team count (4 up to 20 players, 5 from 21).
2. **Run → Animal Call**: tap each player's animal, **Confirm teams** (these teams also play round 1), **Start**, then **Finish team pick**.
3. Each scored round: **Start** → tap 1st/2nd/3rd per team (two teams can share a place) → **Save results** → **Reshuffle** (tap two people to swap; lower mix score = fewer repeat teammates) → **Confirm teams**. The TV shows the new teams for a minute.
4. **Tasks**: tick Completed (and Filmed) when someone shows you their mission done.
5. Watch the time bar. When it goes red it suggests which round to skip; nothing is skipped unless you tap.
6. Once two scored rounds are left, the scores **pause** on phones and the TV: everyone still sees the standings from before those rounds (so they can work out what they need), and points from the final rounds stay secret until the reveal. Hidden-task points keep counting. Scores tab: Show / Hide (hides everything) / Auto (pause). You always see the true table.
7. **Scores → Start reveal**: drumroll, 3rd, 2nd, 1st with confetti, then the final table on the TV and every phone.

Made a mistake? **Undo** (top right) reverts the last saved action, and **Run → Rounds → Edit placings** reopens any finished round. Every change is in `audit_log` with the time and the organiser's email.

**Privacy and safety.** Phones and the TV only get data through `games_public()`, `games_me(token)` and `games_my_welcome(token)` (the person's own card only). These leave out points and ranks while scores are hidden, and a player's task only appears on their own page. On the shared `/me` link a guest taps their name and types their 4-digit code (on their card, and next to their name in Check-in; walk-ins get one automatically and it shows when you add them). The page then opens only on that phone: the key is kept in the phone's browser storage, never in the address bar. A name can be opened on one phone only, and five wrong codes lock it. **Check-in → the player → Reset phone link** (or **Unlock**) signs out their phone and lets them enter the code again; the code itself stays the same. **Setup → Reset games** clears all scores and rounds for test runs (two steps; can't be undone).

**Tests.** `npm test` runs the scoring, tie-break, auto-hide, reshuffle and time-bar unit tests. `supabase/tests/games_checks.sql` simulates a full evening (22 players, 5 teams, a late arrival, an early leaver, a skipped round, undo, the reveal) and checks the access rules. Run it with psql on a throwaway copy of the database, never on the live project.

---

## Project layout

```
src/
  main.tsx, App.tsx, content.ts      entry, routes, fixed invitation copy
  lib/        supabase.ts, api.ts, backend.ts, supabaseBackend.ts, demoBackend.ts, editToken.ts,
              time.ts (Kathmandu formatting), ics.ts, csv.ts, tally.ts, motionPref.tsx
  components/ Hero, StringLights, Tree, Snow, SantaFlyby, Countdown, ExpectStrip, RsvpForm,
              GuestList, Celebration, VenueReveal, MotionToggle, Footer, AddToCalendar, Share
  pages/      Rsvp.tsx, Organiser.tsx
              games/ Console.tsx (+ console/*Tab.tsx), Scores.tsx (TV), Me.tsx (players), Print.tsx
  lib/games/  logic.ts (scoring, reshuffle, time bar: shared by console and tests), api.ts
  styles/     tokens.css (colour tokens; --blue is a placeholder until the brand hex is confirmed)
public/       favicon.svg, og-image.png
supabase/     migrations/0001_init.sql, 0002_open_rsvp.sql, 0003_games.sql, 0004_games_reset.sql, 0005_games_codes.sql, seed.sql,
              tests/rls_checks.sql, tests/games_checks.sql
tests/        games.test.ts (npm test)
```

### Changing the brand blue

Edit `--blue` (light and dark values) at the top of `src/styles/tokens.css`. Also update `theme-color` in `index.html`, `public/favicon.svg` and regenerate `public/og-image.png`.

### Things to know

- All times display in Kathmandu time (`Asia/Kathmandu`, UTC+05:45) whatever the device timezone.
- Invitation wording lives in `src/content.ts`; dates, venue, photos link and open/closed live in the `event_settings` row so organisers can change them without a redeploy.
- A guest who replies from a new device or after clearing browser data sends a new reply (their old one can't be edited from there). If the name matches an existing reply they see a gentle note, and organisers can delete the duplicate from the dashboard.
