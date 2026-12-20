# Investor portal: progress notes

Read this first when switching between laptop and office computer. Newest entry on top.

## 2026-12-20 (Claude Code, cloud session)

Goal: finish the investor portal from the design doc "FatAtelier Investor Portal: design and build plan"
(claude.ai/artifact/AUqtUgjwwcAb8j7aTTiAWu), built on top of this existing room. Supabase project gitkvycewiomelvunxbc.

Done
- Read the whole design doc. Supabase restored and healthy. Took a read-only backup of `members` and `records`
  (3 members, 9 phases, 6 gates, 2 docs, 2 updates, no pledges) before any change.
- Found that this Supabase project also hosts the Xtrim cabinet CRM (leads, orders, vendors, profiles and its own
  `messages` table). Every new portal table is prefixed `inv_` so nothing collides.
- `terms.js`: the terms engine (Quick Capital fixed and sales share, The Blend 12% loan, daily accrual, position card).
  `node tests/terms.test.js` passes all 21 hand-worked cases from the design doc.
- `supabase/migrations/20261220_investor_portal.sql`: written, additive only (new inv_ tables, access rules,
  investor-safe functions, private `investor-files` bucket, the two offerings seeded).
- index.html: hooks so `portal.js` can add sections; rail and sign-in now say FatAtelier Investor portal.

Not done yet
- The migration is NOT applied: the Supabase connector asked for approval and timed out. Apply it next.
- `portal.js` / `portal.css` (Portfolio, Opportunities, opportunity detail, invest flow, Messages, owner Overview,
  Pipeline, Investors, Follow-ups, Offerings editor) still to write, then test in a browser.
- Hosting decided (Dec 20): Cloudflare Pages (free), so the repo can go private. `build.sh` copies only the site files
  into `dist/` (notes, migrations and tests are never published); `_headers` keeps it out of search engines.
  Cloudflare settings: production branch `main`, build command `sh build.sh`, output directory `dist`,
  custom domain investors.fatatelier.com. Then make the repo private (GitHub Settings > General > Danger Zone).
  Claude can't change repo settings from a cloud session; Francis does that click.
- Nothing merged to `main`, so the live site is unchanged.
