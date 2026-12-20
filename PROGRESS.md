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
- Repo is still public. GitHub Pages serves investors.fatatelier.com from `main`; on a free GitHub plan a private repo
  turns Pages off. Decide: GitHub Pro ($4/mo) or move hosting to Cloudflare Pages/Netlify before going private.
- Nothing merged to `main`, so the live site is unchanged.
