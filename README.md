# Singlet Tracker

Hand out and track team singlets. Find a wrestler (or a singlet ID like `R12`) in one search box,
see their singlets, tap to hand out or take back.
Vue 3 + Vite, Supabase backend, hosted on GitHub Pages (same setup as March Matness and Upkeep).

## Screens

- **Hand out**: compact one-line rows (two columns on a laptop). Search by name, weight or singlet ID.
  Sort by last name, first name, weight or singlet. Outlined singlet = on the rack, filled with a check = handed out.
  Tap a singlet to switch it (with Undo). One search match shows big, with *Hand out all*.
- **Rack**: every singlet in rack order (Red, Black, White, then number), with who has it. Add singlets by range.
- **Roster**: sortable table. *Paste roster* takes lines copied from Matboss or a spreadsheet.
- **Manage**: coaching staff list, recent activity, end-of-season reset.

Singlet IDs are a color letter (R, B, W) plus a number. Size is optional.

## Run it

```bash
npm install
npm run dev     # demo mode unless .env.local has Supabase keys
npm test
```

Demo mode (no Supabase keys) runs a made-up team saved in your browser.

## Going live

1. In the Supabase project's SQL Editor, run `supabase/schema.sql`.
2. Run the commented line at the bottom of `schema.sql` with your email to make yourself the first coach.
   Add other coaches from *Manage* in the app; they then create an account with that email.
3. GitHub repo → Settings → Secrets and variables → Actions: add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`
   (the publishable key, never the service_role key). Settings → Pages → Source: *GitHub Actions*. Each push to `main` deploys.
