# Royal Promotions

WhatsApp Channel promotion & marketing website for **Royal Promotions**
(Promote • Grow • Connect). React + Vite front end, Node.js back end with
built-in SQLite (`node:sqlite`) — no external database and no native
modules required. Contact / orders run through the WhatsApp icon buttons on the site (the number is not displayed).

## Features

- Animated marketing site: preloader, welcome popup, rotating hero word,
  services, 4-step process, why-choose-us, count-up stats, featured
  channels auto-carousel, 3 pricing packages, 8-question FAQ accordion,
  blog with article reader, enquiry form, About / Privacy / Terms /
  Disclaimer pages, cookie banner, floating WhatsApp button.
- Fully mobile responsive (360–430px phones, no sideways scrolling).
- Back end persists packages, featured channels, blog posts, welcome
  popup settings and enquiries in SQLite. Sample data is seeded once and
  clearly marked **Sample** until replaced in the admin panel.
- **Admin Panel only at the separate path `/royal-admin-panel`** — it is
  never linked from the website. Phone-friendly tabs for overview,
  enquiries, packages, channels, blog, popup, login activity and settings.

## Run locally

Requires Node.js 22.5 or newer.

```bash
npm install
cp .env.example .env   # set OWNER_EMAIL / OWNER_PASSWORD
npm run build
npm start
```

- Website: http://localhost:3000
- Admin Panel (owner only): http://localhost:3000/royal-admin-panel

## Deploy on Render

1. Push this code to GitHub.
2. Render dashboard → **New → Web Service** → connect the repository.
3. Build command: `npm install && npm run build`
4. Start command: `npm start`
5. Environment variables:
   - `OWNER_EMAIL` — your owner email (used to sign in to the admin panel)
   - `OWNER_PASSWORD` — your owner password (choose it yourself, never share it)
   - `OWNER_CHANNEL_LINK` — your official WhatsApp Channel link
     (`https://whatsapp.com/channel/...`). On start, if no channel link is
     saved in the database, the server seeds this one (and fetches its DP),
     so the "Join Our Official WhatsApp Channel" button on the homepage,
     Channels page and footer survives Render redeploys that wipe SQLite.
     A link saved in Admin → Settings wins while the database survives.
   - `DATABASE_PATH` — optional; point it at a persistent disk if you add one
6. Deploy, then open `https://your-service.onrender.com/royal-admin-panel`
   and sign in with `OWNER_EMAIL` / `OWNER_PASSWORD`.

### Owner access notes

- Render Free wipes the SQLite file on every deploy/restart. Because the
  owner account is recreated from `OWNER_EMAIL` / `OWNER_PASSWORD` on
  start (only when no admin exists), the same login keeps working.
  Packages, channels, blog posts and enquiries reset to the sample seed
  unless you attach a persistent disk and set `DATABASE_PATH` to it.
- Fallback: if `ADMIN_SETUP_CODE` is not set, the server generates a
  one-time setup / recovery code and prints it in the server logs as
  **OWNER SETUP / RECOVERY CODE** (also saved in
  `data/admin-setup-code.txt`). Use it at `/royal-admin-panel` for first
  setup or to reset a forgotten owner password.
- The panel records every admin **login attempt** (successful and failed,
  with email, time, IP and browser) under **Login Activity**, together
  with saved account/enquiry emails. **Settings** lets you change the
  admin password (current password required; other sessions are signed
  out) and set/change the access code. A password changed in Settings is
  stored hashed in the database and keeps working until a redeploy wipes
  the database — then the owner is recreated from `OWNER_PASSWORD`, so
  update that environment variable too if you want the new password to
  survive redeploys.
- **WhatsApp Channel link:** in **Settings → WhatsApp Channel Link**,
  paste your channel link (`https://whatsapp.com/channel/...`) and a
  “Join Our WhatsApp Channel” button appears in the Featured Channels
  section and footer (clear the field to remove it). Each featured
  channel in **Channels** also has its own **WhatsApp Channel Link**
  field — paste the link and the channel **DP and name are fetched
  automatically** (editable before saving; if WhatsApp blocks the
  fetch, type the name yourself and save anyway). Cards show the round
  DP with a “Join Channel” button.
- Inside the panel you can also set an **access code** (8+ characters,
  stored hashed; 5 wrong tries lock unlocking for 15 minutes; sessions
  expire after 12 hours).
- Never commit `.env`, the database, or `data/admin-setup-code.txt` to
  GitHub — `.gitignore` already excludes them.

## Project structure

- `client/src/App.tsx` — website + admin panel UI
- `client/src/theme.css` — design system, animations, responsive rules
- `client/src/assets/logo.ts` — owner logo embedded as a data URI
- `client/index.html` — title / SEO meta
- `server/src/index.ts` — Node server, SQLite schema, seed data, actions API
- `.env.example` — environment variables explained
