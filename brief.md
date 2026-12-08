Briz Christmas RSVP — Build Brief for Claude Code
8 Dec 2026 · @Himanshu
Summary
Build a one-page, festive RSVP site for the Briz Christmas Get-Together on Friday, 18 December 2026. The code lives in GitHub, Supabase holds the data, and the site must be live by Wednesday, 9 December, when invitations go out.
• Guests open one link, see a lovely animated invitation (gentle snow, twinkling lights, Santa's sleigh flying past now and then), reply in under a minute, and watch the guest list update live.
• Organisers sign in to a private dashboard with headcount, food counts, spending ranges, notes, song requests and CSV export, and can update the venue once it is booked.
• Reference prototype to match in content and spirit: Briz Christmas RSVP prototype. This brief supersedes it wherever they differ.
Out of scope: payments, Secret Santa (run separately in the office), email sending, multiple events.
Event content
All event details come from one event_settings row in Supabase, so organisers can change the venue or time without a redeploy. Seed it with these values.
Field
Value
Title
A cozy Christmas get-together
Kicker
The Briz team invites everyone at Briz
Date and time
Friday, 18 December 2026, 6:00 PM to 9:30 PM, Asia/Kathmandu (UTC+05:45)
Venue
"Cozy cafe near the office, announced soon" until set; then venue name, area and a Google Maps link
How it works
Pay for what you eat; plus-ones welcome and pay for their own
Dress code
A touch of blue, green or white
RSVP deadline
Tuesday, 15 December 2026, 11:59 PM Kathmandu time
Host line
The Briz team brings the lights, cake, games and prizes
Intro paragraph: "Warm drinks, good food and a few silly games. The Briz team brings the lights, cake and prizes; everyone orders what they like and pays for what they eat. Plus-ones are welcome."
A short "What to expect" strip under the hero: icebreaker, Christmas and Briz quiz with prizes, Briz Awards, cake cutting, group photo and reel, antakshari or karaoke. Add one line: "We'll take photos and short videos for Briz socials; tell the organisers if you'd rather not appear."
All times display in Kathmandu time regardless of the viewer's device timezone.
Pages and features
Two routes: the public RSVP page at / and a private organiser dashboard at /organiser. Build mobile first; most guests will open the link from a team chat on their phone.
RSVP page (/)
1.  Hero invitation: kicker, title, intro, the four facts (when, where, how it works, dress code), a primary "RSVP by Tue, 15 Dec" button that scrolls to the form, and an illustrated Christmas tree with gifts. String lights hang across the top; snow falls over everything; Santa's sleigh crosses the sky now and then (see Motion).
2.  Live countdown: days, hours and minutes to 6:00 PM on 18 December, with the digits flipping as they change.
3.  Add to calendar: Google Calendar link plus a downloadable .ics file, both carrying the venue once set.
4.  What to expect strip: five small illustrated cards (quiz, awards, cake, photo corner, antakshari), revealed with a soft stagger on scroll.
5.  Reply form: fields in Form fields and validation. On submit, a celebration (snow burst from the button and a gift box that pops open) and a "You're on the list" card with an Edit button.
6.  Who's coming: three counters (Coming including plus-ones, Maybe, Can't make it), a food line (veg, non-veg, vegan, including plus-ones), and the guest list grouped by status, updating live as replies arrive. New names slide in with a short highlight.
7.  Share: "Copy invite link" and a WhatsApp share link with pre-filled invitation text.
8.  Footer: "Hosted with love by the Briz team", privacy line, and a toggle to turn snow and motion off.
Page states
State
When
What changes
First visit
No reply from this browser
Empty form, "Send my RSVP"
Returning guest
Reply exists for this browser
Greeting "Welcome back, <name>", form pre-filled, "Update my RSVP"
Venue revealed
Organiser sets the venue
Venue name, area and map link appear with a one-time reveal animation
RSVP closed
After 15 Dec, 11:59 PM, or organiser closes it
Form becomes read-only; note to message the organisers for late changes
Party day
18 Dec
Countdown reads "Tonight!" and the map link is the primary button
After the party
From 19 Dec
"Thanks for coming" banner with an optional photos link set by organisers
Offline or error
Supabase unreachable
Friendly message, form keeps what was typed, retry button
Organiser dashboard (/organiser)
• Sign-in by email magic link; only addresses in the organisers table get in.
• Headline numbers: people to book for (yes + their plus-ones + half of maybes and their plus-ones, rounded up), coming, maybe, can't make it, plus-ones.
• Spending ranges: a horizontal bar per range (Rs 500 to 1,000, Rs 1,000 to 1,500, Rs 1,500 to 2,000) for those coming or maybe. Visible only here.
• Food counts: veg, non-veg, vegan, including plus-ones.
• Table of replies: sortable and searchable, with all fields, last-updated time, and a delete button for duplicates.
• Lists: allergies and notes; song requests as a copyable playlist.
• Event settings form: venue name, area, map URL, start and end time, RSVP open or closed, photos link.
• Export: download all replies as CSV.
Form fields and validation
The form is one calm column; choices are large pill buttons (radio inputs underneath), at least 44 px tall.
Field
Type
Required
Rules and copy
Your name
Text, max 60
Yes
Trimmed; "Please add your name."
Team
Text, max 40
No
Placeholder "Design, Sales, Engineering…"
Will you join us?
Pills: Yes, count me in · Maybe · Can't make it
Yes
Choosing "Can't make it" hides every field below except the button, and clears them on save
Food preference
Pills: Vegetarian · Non-veg · Vegan
If coming or maybe
"Please pick a food preference so we can brief the venue."
Comfortable spend on food and drinks
Pills: Rs 500 to 1,000 · Rs 1,000 to 1,500 · Rs 1,500 to 2,000
If coming or maybe
Hint: "Helps us pick a place that suits everyone. Only the organisers see this." Stored in a separate private table
I'm bringing a plus-one
Checkbox
No
Hint: "They pay for what they eat too." Opens the two plus-one fields with a smooth height animation
Plus-one's name
Text, max 60
No
Shown on the guest list as "+1 <name>"
Plus-one's food preference
Pills, same three
If plus-one ticked
"Please pick your plus-one's food preference."
One song for the party playlist
Text, max 80
No
Placeholder "Song and artist"
Allergies or anything we should know
Textarea, max 300
No
Visible to organisers only
Photo consent
Checkbox, ticked by default
No
"I'm happy to appear in photos and videos for Briz socials"
Validation runs on submit, scrolls to the first problem, and shows the message under that field. The button shows a spinner while saving and cannot be double-submitted. Validate the same rules in the database with check constraints.
Visual design
The site should feel like a printed holiday invitation in Briz blue: a deep winter-blue night sky on top, warm and calm below, Christmas in every detail but never cluttered.
Colour tokens
Define these as CSS variables (and Tailwind theme colours). Replace --blue with Briz's exact brand blue once confirmed.
Token
Light
Dark
Use
--blue
#1747B8
#0F2F80
Hero sky, primary buttons, selected pills
--blue-deep
#0B2466
#061536
Night gradient bottom, light wire
--ice
#CFE0FF
#CFE0FF
Kicker text, snow tint, focus ring
--pine
#1F8A5B
#2FA36B
Tree, plus-one tag, success states
--berry
#D83A4A
#E5566A
Tiny accents only: berries, a few bulbs, error text
--silver
#DBE4F5
#9FB0D3
Ornaments, dividers, star glow
--bg
#F1F5FC
#08142E
Page background below the hero
--card
#FFFFFF
#0F1F44
Form and guest-list cards
--ink
#0F1A33
#E8EEFB
Body text
--muted
#53607A
#9FB0D3
Hints, secondary text
Follow the system light or dark setting. All text meets WCAG AA contrast.
Typography
• Headings: Fraunces 600 to 700 (Google Fonts), the word "get-together" in italic with a mint tint (#BFFFDC) on the hero.
• Body and UI: Outfit 400, 500, 600.
• Sizes: hero title 36 to 60 px fluid, section titles 32 px, body 16 to 17 px, hints 14 px, nothing under 13 px.
Layout
• Hero: full-width blue band with a soft radial glow; text left, tree right on desktop; tree above text below 760 px.
• Below: two cards side by side on desktop (reply form, who's coming); stacked below 860 px, form first.
• Max content width 1180 px; generous padding; rounded 18 px cards with a 1 px border; pill buttons fully rounded.
Illustrations (inline SVG, hand-built)
• String lights: a sagging wire across the top of the hero with about 24 bulbs in white, ice blue, pine green and the odd berry red.
• Christmas tree: three layered green tiers with a shadow side and a light edge, white garland dashes, blue, white and silver ornaments, a white star with a glow; gifts in white, blue and green at the base.
• Santa's sleigh: Santa in a sleigh pulled by two to four reindeer in silhouette or flat colour, small gold bells on the reins and a sack of gifts in the sleigh. Original drawing, no copied artwork.
• Small icons for the What to expect cards: quiz card, trophy, cake, camera, microphone; simple line style.
• Optional: Briz logo in the footer and on the cake illustration if the team supplies an SVG.
Motion and effects
Motion should feel gentle and magical, never busy: one ambient layer (snow, lights), one recurring surprise (Santa), and small rewards on interaction. Use Motion for React (npm install motion, import from motion/react) for UI animation and a single canvas for snow.
Effect
Behaviour
Timing and limits
Light snow
Canvas layer over the whole page, pointer-events: none. Three depth layers of round flakes (1 to 4 px, 40 to 90% white), drifting down with a slow sine sway; nearer flakes are bigger and faster
About 70 flakes on desktop, 35 on phones; 60 fps with requestAnimationFrame; pauses when the tab is hidden; resizes with the window
Snow settling
A thin snowdrift line builds along the bottom edge of the hero over the first 20 seconds
Once per visit
Santa's sleigh fly-by
Santa and reindeer cross the hero sky on a gentle arc, left to right, with reindeer legs in a 3-frame gallop loop, a faint sparkle trail, and the sleigh bobbing slightly
First pass 6 to 10 seconds after load; then every 45 to 75 seconds at random; each pass 7 to 9 seconds; sometimes right to left at a smaller size, as if further away
Santa easter egg
Clicking or tapping the sleigh drops a small gift that falls and bursts into snowflakes, with a tiny "Ho ho ho!" speech bubble
Max once per pass
Twinkling lights
Each bulb's glow pulses on its own delay, like a real string
2.5 to 3.5 s cycle
Star glow
The tree star breathes softly
4 s cycle
Hero entrance
Kicker, title, intro, facts and buttons fade up in sequence; the tree grows up from its base
About 80 ms stagger, finished within 1.2 s
Countdown
Digits flip when they change
Spring, 300 ms
Section reveals
Cards fade and rise 12 px as they enter the viewport
Once each
Pills and buttons
Press scales to 0.97; selected pill fills with a quick ink spread
Under 200 ms
Plus-one fields
Expand and collapse with animated height
250 ms
Submit success
A burst of 30 to 40 snowflake and star particles from the button, then the confirmation card springs in and a gift box lid pops open
About 1.5 s total
Live guest list
New or changed rows slide in with a short blue highlight; counters tick up
Layout animation
Venue reveal
When the venue appears, a ribbon unties and the venue card slides out
Once per visitor
Optional extra: a "Sleigh bells" sound toggle in the footer, off by default, playing a short, royalty-free chime when Santa passes.
Reduced motion and performance
• With prefers-reduced-motion: reduce, or when the visitor turns motion off in the footer: no snow, no fly-by, no twinkle; entrances become simple fades. Remember the choice in localStorage.
• Snow and Santa must not block clicks, cover text for long, or cause layout shift.
• Keep the main thread free: no more than one canvas, and Santa is an SVG moved with transforms only.
Tech stack, repo and deployment
A static single-page app in a GitHub repo, deployed automatically on every push to main, talking directly to Supabase with the publishable key and row-level security.
Layer
Choice
Build
Vite + React 18 or 19 + TypeScript
Styling
Tailwind CSS with the colour tokens as CSS variables
Animation
Motion for React (motion/react); canvas for snow
Routing
React Router with two routes, / and /organiser
Data
@supabase/supabase-js v2: Postgres, Auth, Realtime
Hosting
GitHub Pages via a GitHub Actions workflow (Vercel or Netlify linked to the repo also fine)
Abuse protection
Cloudflare Turnstile on anonymous sign-in, enabled in Supabase Auth settings
Suggested repo layout:
briz-christmas-rsvp/
  src/
    main.tsx, App.tsx
    lib/        supabase.ts, time.ts (Kathmandu formatting), ics.ts, csv.ts
    components/ Hero, StringLights, Tree, Snow, SantaFlyby, Countdown,
                ExpectStrip, RsvpForm, GuestList, Celebration, VenueReveal,
                MotionToggle, Footer
    pages/      Rsvp.tsx, Organiser.tsx
    styles/     tokens.css
  public/       favicon (a small snowflake in Briz blue), og-image.png
  supabase/
    migrations/ 0001_init.sql
    seed.sql
  .github/workflows/deploy.yml
  .env.example
  README.md
Deployment details:
• Environment variables: VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, stored as GitHub Actions secrets and in a local .env that is git-ignored. Never put the secret or service-role key in the client or the repo.
• GitHub Pages needs a SPA fallback: copy index.html to 404.html in the build, and set Vite's base to the repo path unless a custom domain is used.
• Add an Open Graph image and title so the link previews nicely in WhatsApp and team chat: winter-blue card, tree, "Briz Christmas Get-Together · Fri 18 Dec".
• README covers: creating the Supabase project, running the migration, enabling anonymous sign-ins and Turnstile, adding organiser emails, local dev, and deploy.
Supabase: data, security and auth
Four tables: public guest-list data in rsvps, private spending range and notes in rsvp_private, one event_settings row, and an organisers email allowlist. Row-level security does all the protecting; the client only ever holds the publishable key.
Auth model
• Guests reply without creating an account. On their first submit, the app calls supabase.auth.signInAnonymously() (with a Turnstile token) and saves the reply under that user's id. supabase-js keeps the session in the browser, so returning on the same device pre-fills and edits the same reply. Reading the guest list needs no sign-in.
• Limitation to handle: a new device or cleared browser data means a new anonymous user. If a submitted name matches an existing reply, show a gentle note ("Looks like you may have replied from another device; the organisers can tidy duplicates"), and organisers can delete duplicates from the dashboard.
• Organisers sign in at /organiser with an email magic link (signInWithOtp, redirect back to /organiser). Access is granted only if their email is in organisers and the session is not anonymous. Add the site URL and /organiser to Supabase's allowed redirect URLs.
Schema and policies (supabase/migrations/0001_init.sql)
-- Organisers allowlist
create table public.organisers (email text primary key);

create or replace function public.is_organiser()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false
     and exists (select 1 from public.organisers o
                 where lower(o.email) = lower(auth.jwt() ->> 'email'));
$$;

-- Single row of event details
create table public.event_settings (
  id            int primary key default 1 check (id = 1),
  starts_at     timestamptz not null default '2026-12-18 18:00:00+05:45',
  ends_at       timestamptz not null default '2026-12-18 21:30:00+05:45',
  rsvp_deadline timestamptz not null default '2026-12-15 23:59:00+05:45',
  rsvp_open     boolean not null default true,
  venue_name    text,
  venue_area    text,
  venue_map_url text check (venue_map_url is null or venue_map_url like 'https://%'),
  photos_url    text check (photos_url is null or photos_url like 'https://%'),
  updated_at    timestamptz not null default now()
);

create or replace function public.rsvp_is_open()
returns boolean language sql stable security definer set search_path = public as $$
  select rsvp_open and now() <= rsvp_deadline from public.event_settings where id = 1;
$$;

-- Public guest-list data
create table public.rsvps (
  user_id    uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 60),
  team       text check (char_length(team) <= 40),
  status     text not null check (status in ('yes','maybe','no')),
  food       text check (food in ('veg','nonveg','vegan')),
  plus_one   boolean not null default false,
  plus_name  text check (char_length(plus_name) <= 60),
  plus_food  text check (plus_food in ('veg','nonveg','vegan')),
  song       text check (char_length(song) <= 80),
  photo_ok   boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status = 'no' or food is not null),
  check (not plus_one or (status <> 'no' and plus_food is not null))
);

-- Private: only the guest and organisers can read
create table public.rsvp_private (
  user_id     uuid primary key default auth.uid() references public.rsvps(user_id) on delete cascade,
  spend_range text check (spend_range in ('500-1000','1000-1500','1500-2000')),
  note        text check (char_length(note) <= 300),
  updated_at  timestamptz not null default now()
);

create or replace function public.touch_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;
create trigger rsvps_touch   before update on public.rsvps          for each row execute function public.touch_updated_at();
create trigger private_touch before update on public.rsvp_private   for each row execute function public.touch_updated_at();
create trigger event_touch   before update on public.event_settings for each row execute function public.touch_updated_at();

alter table public.organisers     enable row level security;
alter table public.event_settings enable row level security;
alter table public.rsvps          enable row level security;
alter table public.rsvp_private   enable row level security;

-- organisers: no direct client access (is_organiser() reads it as definer)

-- event_settings
create policy "event readable"   on public.event_settings for select to anon, authenticated using (true);
create policy "organisers edit"  on public.event_settings for update to authenticated
  using (public.is_organiser()) with check (public.is_organiser());

-- rsvps
create policy "guest list readable" on public.rsvps for select to anon, authenticated using (true);
create policy "insert own reply"    on public.rsvps for insert to authenticated
  with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "update own reply"    on public.rsvps for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "organisers delete"   on public.rsvps for delete to authenticated using (public.is_organiser());

-- rsvp_private
create policy "read own or organiser" on public.rsvp_private for select to authenticated
  using (user_id = auth.uid() or public.is_organiser());
create policy "insert own private"    on public.rsvp_private for insert to authenticated
  with check (user_id = auth.uid() and public.rsvp_is_open());
create policy "update own private"    on public.rsvp_private for update to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid() and public.rsvp_is_open());

-- Live updates
alter publication supabase_realtime add table public.rsvps, public.event_settings, public.rsvp_private;
supabase/seed.sql:
insert into public.event_settings (id) values (1) on conflict do nothing;
insert into public.organisers (email) values ('organiser@your-company.com');  -- replace with real emails
Data flow
1.  Page load: read event_settings and all rsvps; subscribe to Realtime changes on both. If a session exists, also read this user's rsvp_private row to pre-fill.
2.  Submit: ensure a session (anonymous sign-in with the Turnstile token), then upsert rsvps on user_id, then upsert rsvp_private. If status is "no", save food, plus-one fields, song and spending range as null.
3.  Organiser dashboard: read rsvps joined with rsvp_private, subscribe to Realtime on both, compute totals client-side, export CSV in the browser.
Write a few SQL or integration checks that confirm: an anonymous visitor cannot read rsvp_private; a guest cannot edit another guest's reply; nobody can write after the deadline; a non-allowlisted email cannot read private data.
Quality bar and acceptance checklist
The build is done when every box below is ticked on a real phone and a laptop, in light and dark mode.
Accessibility
[ ] Every control reachable and usable by keyboard, with a visible focus ring
[ ] Pills are real radio inputs in a fieldset with a legend; errors announced via aria-live
[ ] Text contrast meets WCAG AA over the blue hero and on cards
[ ] Snow, Santa and twinkle stop with reduced motion or the footer toggle
[ ] Decorative SVGs are aria-hidden; the tree has a short alt label
Performance
[ ] Lighthouse mobile: Performance 90+, Accessibility 95+, Best Practices 95+
[ ] First screen visible in under 2 seconds on a 4G phone; fonts use display=swap
[ ] Snow holds 60 fps on a mid-range Android phone and pauses in background tabs
[ ] No horizontal scrolling at 360 px wide
Behaviour
[ ] A guest can reply, reload, and see their reply pre-filled and editable
[ ] "Can't make it" hides and clears food, spend, plus-one, song and notes
[ ] Plus-ones count in Coming, the booking number, and food counts
[ ] The guest list updates live in a second browser within 2 seconds
[ ] Spending ranges and notes never appear on the public page or in its network responses
[ ] Replies are refused after the deadline or when organisers close RSVPs, with a clear message
[ ] Organiser sign-in works by magic link; non-organisers see "You don't have access"
[ ] Organisers can set the venue, and guests see the reveal without reloading
[ ] CSV export opens correctly in Excel and Google Sheets, including Nepali names
[ ] Google Calendar link and .ics both show 18 Dec, 6:00 to 9:30 PM Kathmandu time
[ ] Santa first appears within 10 seconds, then every 45 to 75 seconds, never overlapping the form
[ ] Link preview shows the Open Graph image in WhatsApp