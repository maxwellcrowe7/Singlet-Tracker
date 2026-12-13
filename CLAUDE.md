# CLAUDE.md

Guidance for Claude Code when working in this repository.

## What this is

Singlet Tracker: hand out and track a wrestling team's singlets. Vue 3 + Vue Router (hash routing) built with Vite, data in Supabase, deployed to GitHub Pages by a GitHub Action. Code layout follows ~/Desktop/March Matness. Visual style is deliberately different: a plain checkout-sheet look (modeled on Snipe-IT's asset list), light theme, red/black/white only, square corners, no cards, pills, shadows or color bars. Keep it that way.

## Commands

- `npm run dev`: local dev server (real data if `.env.local` has keys)
- `npm test`: Vitest (also runs in CI; a failing test blocks deploy)
- `npm run build`: production build to `dist/`
- Preview config `demo` in `.claude/launch.json` runs demo mode on port 5181.

## Deploy

`.github/workflows/deploy.yml` runs on every push to `main`: `npm ci` → `npm test` → `npm run build` → GitHub Pages. Supabase values come from repository secrets. Pushing to `main` is deploying.

## Layout

- `src/domain/`: pure logic, no Vue or Supabase. `singlets.js` (IDs like R12, rack order, ranges), `roster.js` (name handling, pasted rosters, sorting incl. by R/B/W number, search). Covered by `tests/domain.test.js`.
- `src/data/`: `store.js` (shared reactive state, `act()` runs a change then reloads, `setOut()` with Undo), `supabaseApi.js` and `demoApi.js` with the same interface. Keep them in step.
- `src/views/`: Sign-out sheet (`/`, `SheetView.vue`), Rack, Settings (`ManageView.vue`). `src/components/`: singlet tag, dialogs, toast.
- Wrestlers have name, size and notes only (no weight or grade; the user asked for that).

## Supabase

- Shared project ("Personal Tools"). Every object is prefixed `singlet_`. Never touch others.
- Access is team-wide: anyone whose email is in `singlet_coaches` can read and write everything (`singlet_is_coach()`). New tables need RLS with that check, explicit grants to `authenticated`, and the realtime publication.
- `singlet_log` is written only by the `singlet_track` trigger. `demoApi.js` copies its rules; change both together.
- `supabase/schema.sql` is the full current schema and is safe to re-run. For changes, add a dated `supabase/migrations-YYYY-MM-DD-<name>.sql` and update `schema.sql`; the user runs SQL by hand in the SQL Editor.
- Only the anon/publishable key belongs in this app.
