# Singlet Tracker

Hand out and track team singlets. Find a wrestler (or a singlet ID like `R12`) in one search box,
see their singlets, tap to hand out or take back.
Vue 3 + Vite, Supabase backend, hosted on GitHub Pages (same setup as March Matness and Upkeep).

## Screens

The look is modeled on an equipment checkout tool (Snipe-IT's asset list) and a paper sign-out sheet:
one dense table, hairline rules, square corners, red/black/white only.

- **Sign-out sheet** (home): one row per wrestler with their size and a column each for Red, Black and White.
  Tap a number to check that singlet out (it turns black) or back in, with Undo. Tap a column head to sort:
  name, size, or a color in rack order. Search by name, singlet ID (`R12`) or bare number (`12`).
  Add wrestlers one at a time or paste a roster from Matboss or a spreadsheet.
- **Rack**: one numbered list per color with size and who it's assigned to. Add singlets by range.
- **Settings**: coaching staff list, recent activity, end-of-season reset.

Singlet IDs are a color letter (R, B, W) plus a number. Size is optional on both wrestlers and singlets;
a singlet whose size doesn't match its wrestler shows that size in red on the sheet.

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
