# Briz Christmas RSVP

A one-page, festive RSVP site for the Briz Christmas Get-Together (Friday, 18 December 2026), plus a private organiser dashboard.

- **Guests** open `/`, see the animated invitation and reply in under a minute. No sign-in of any kind. The page shows the live headcount only; names stay with the organisers.
- **Organisers** sign in at `/masu` with their email and password to see headcount, food counts, spending ranges, notes, song requests, edit the venue and export CSV.

Stack: Vite + React + TypeScript, Tailwind CSS, Motion for React, Supabase (Postgres, Auth, Realtime), GitHub Pages.

---

## 1. Create the Supabase project

1. Create a project at [supabase.com](https://supabase.com) (pick a region close to Kathmandu, e.g. Mumbai or Singapore).
2. **Run the migrations**, in order: SQL Editor → paste `supabase/migrations/0001_init.sql` → Run, then the same with `supabase/migrations/0002_open_rsvp.sql`.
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

## Project layout

```
src/
  main.tsx, App.tsx, content.ts      entry, routes, fixed invitation copy
  lib/        supabase.ts, api.ts, backend.ts, supabaseBackend.ts, demoBackend.ts, editToken.ts,
              time.ts (Kathmandu formatting), ics.ts, csv.ts, tally.ts, motionPref.tsx
  components/ Hero, StringLights, Tree, Snow, SantaFlyby, Countdown, ExpectStrip, RsvpForm,
              GuestList, Celebration, VenueReveal, MotionToggle, Footer, AddToCalendar, Share
  pages/      Rsvp.tsx, Organiser.tsx
  styles/     tokens.css (colour tokens; --blue is a placeholder until the brand hex is confirmed)
public/       favicon.svg, og-image.png
supabase/     migrations/0001_init.sql, 0002_open_rsvp.sql, seed.sql, tests/rls_checks.sql
```

### Changing the brand blue

Edit `--blue` (light and dark values) at the top of `src/styles/tokens.css`. Also update `theme-color` in `index.html`, `public/favicon.svg` and regenerate `public/og-image.png`.

### Things to know

- All times display in Kathmandu time (`Asia/Kathmandu`, UTC+05:45) whatever the device timezone.
- Invitation wording lives in `src/content.ts`; dates, venue, photos link and open/closed live in the `event_settings` row so organisers can change them without a redeploy.
- A guest who replies from a new device or after clearing browser data sends a new reply (their old one can't be edited from there). If the name matches an existing reply they see a gentle note, and organisers can delete the duplicate from the dashboard.
