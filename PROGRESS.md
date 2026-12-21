# Investor portal: progress notes

Read this first when switching between laptop and office computer. Newest entry on top.

## 2026-12-20, afternoon (Claude Code, cloud session)

- Live on Cloudflare Pages (https://the-blend-investors.pages.dev), built from main c064628. Francis signs in as owner,
  so he lands on owner screens; the investor screens are behind the "Investor view" switch.
- Added (PR #2): owner Home banner "See exactly what an investor sees" with "Walk the invest steps" (a sample
  walk-through of all six steps, nothing saved) and "Play How it works"; an "Investor view" button on Home; a
  "Back to owner view" bar while previewing. Animations: page entrance, step tracker, raise/phase bars, animated
  "How it works" (seven drawn scenes that play on their own). Fixed a stray "null" on the Funding step.
- Signed-out front page (PR #2): story hero with The Blend rendering, "Two ways to invest" cards (Quick Capital,
  The Blend) with NO rates, minimums or returns, the How it works animation playing, sign-in panel, 506(b) note.
  Rule 506(b) bars a public offer, so terms stay behind sign-in; confirm the wording with the attorney.
- How it works rebuilt to the design doc storyboard: 8 animated drawn scenes (invite envelope, blueprint + turning
  cube, design/make/build with CNC and crew, two doors, handshake/sign/safe, building rising + ledger, referral,
  end card), Replay, Skip; still frames with reduced motion. Cloudinary not needed for this.
- Found: Joseph's row in `members` is gone (his sign-in account still exists), so he can't open the portal. Francis decided
  (Dec 20) to leave him off; don't restore unless he asks.

## 2026-12-20, later (Claude Code, cloud session)

Status: portal built and tested on branch `claude/nifty-bell-w4772x` (draft PR #1). Not live yet: nothing merged to `main`.

Done
- Migration applied to the live database (as `investor_portal`). Access rules checked with a rolled-back test:
  investors see only their own investments, messages and files; can't skip stages, insert rows directly, or go
  below the minimum; Dami (no investments) sees nothing of Joseph's; signed-out visitors see nothing.
- `portal.js` + `portal.css`: Portfolio, Opportunities (two ways to invest + comparison), opportunity detail with
  calculator, invest flow (interest, your details with W-9/W-8BEN upload, suitability questions, wire sent),
  Messages, "How it works"; owner Home, Follow-ups (rules from the design doc), Pipeline board (drag to move),
  Investors and person record (timeline, log call, notes, snooze), Offerings editor. The Blend room keeps working.
- Tests: `node tests/terms.test.js` (21 cases) and `node tests/ui.test.js <shots dir>` (Playwright, in-browser
  Supabase stand-in, 41 checks, desktop and phone) all pass.

Next (Francis)
1. Cloudflare Pages: connect this repo; production branch `main`; build command `sh build.sh`; output `dist`;
   custom domain investors.fatatelier.com (Cloudflare walks you through the DNS change).
2. Make the repo private: GitHub > Settings > General > Danger Zone > Change visibility.
3. OK the merge of PR #1 to `main`, then sign in at https://investors.fatatelier.com with your owner email.
4. Before real money: attorney 506(b) papers; then switch "Attorney reviewed" on in Offerings (shows "Why FatAtelier").

Not built yet: email alerts to Francis (reminders are in the app), payout statements (phase 6), animated explainer
(a still-frame "How it works" is in place).

## 2026-12-20, earlier (Claude Code, cloud session)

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

## Dec 20 — Front page and "How it works" redesigned (Francis rejected the first version)
- Why: Francis said the pictures were weak, the drawn animations looked unrealistic and "like Claude", the orange palette had to go, and the logo was missing.
- New palette, used across the whole app: charcoal #151514, warm stone #F2EFEA, paper #FBFAF7, muted brass #B5A27E (dark brass #7A6643 for small text). Primary buttons are now charcoal. Fonts: Newsreader (headlines, editorial serif) and Inter (body).
- Logo: no logo file was found in the repo, Supabase storage or Cloudinary. The page uses the FatAtelier double-wave mark with the wordmark until Francis sends the real file (an SVG is best). To swap it in, replace `faMark()`/`faLogo()` in portal.js and icon.svg.
- Real images live in `img/` (built into dist by build.sh): Blend renders from Supabase project-media (aerial, front, rear, kitchen, study, elevations), the CNC gantry photo from the shop (Cloudinary techno1-avid) and Xtrim vanity/pantry renders. Floor plans were left out on purpose because the page is public. living.jpg was dropped because a TV in the render shows news logos.
- Signed-out front page (`portalGate` in portal.js, `.lx-*` in portal.css): full-screen hero slideshow of the renders, a scrolling story with a fixed picture (Design → Made in our Newark shop → Built by the same team → Finished → Every phase and every dollar in view, with a live progress overlay), two ways to invest (still no rates or minimums, under Rule 506(b)), a closing invitation and the 506(b) footer. Sign-in now opens in a side drawer; `#signin` in the URL opens it directly.
- "How it works" (`hiwPlayer` and `HIW_SCENES`) is now 7 photographic scenes with crossfades, a slow zoom and progress bars, replacing the drawn SVG cartoons.
- Tests: terms 21/21; UI all pass, including new checks for the story, the drawer and the absence of sideways scroll on phone.

## Dec 20 (later) — Front page rebuilt again, Tesla-style, as the business
- Francis on a call: bring back the agreed Xtrim Cabinets + FatAtelier story and How it works; speak as the business, never as Francis; bright palette (white, dark oak, deep green, money green, a touch of teal), not gloomy; square edges, no rounded cards; scroll through the animation like Apple/Tesla pages; use Cloudinary photos.
- Palette, used app-wide: white #FFFFFF / paper #F6F5F0, dark oak #4A3426, deep green #0F3D2E (rail, primary), money green #1FAA6B (main buttons with dark text #06261B for contrast; #12875A for green text on white), teal #14B8A6 (progress lines). Corners are square on the front page (2px max on buttons).
- Front page order: hero (The Blend front render: "Invest with the team that designs it, makes it and builds it.") → a pinned reel where scrolling scrubs through Xtrim kitchens → the Newark shop → FatAtelier/The Blend, and scrolling back reverses it → Quick Capital and The Blend, full-bleed → Why invest with us (one firm drawing to keys; 10,000 sq ft shop at 115 Hanford St; 10+ years, AIA, RIMOWA SoHo and Madison Ave; every dollar in view) → How it works, 4 pinned steps (We talk, You choose, We sign, You get paid) → closing invitation → footer (FatAtelier · Xtrim Cabinets, Newark NJ, 506(b) note).
- Desktop: picture on the left, words and sign-in on the right (Home, Why us, How it works). Phone: picture on top.
- Never write "friends and family" anywhere (Francis, Dec 20); use "By invitation", "Private investors" or "invited investors".
- Text on the public page: no names, no phone number, no rates, amounts or percentages. The sign-in help line is swapped for "Email us" on this page only.
- Photos: Cloudinary (veez5nrw), delivered with f_auto,q_auto,w_<screen>: xtrim/01_hero, 02_island, 03_macro, 04_drawer, 05_tall, 06_evening, asooke-cargo/01_shop_foreman. Blend renders come from img/. Do not use render-101-* (a client's house).
- "How it works" in the portal now tells the same business story, with no personal references.
- Still to do: the real logo file (none found; the wave mark + "FatAtelier | Xtrim Cabinets" stands in). Inside the signed-in portal, messages still say "Francis" (e.g. "Write to Francis"); change these if he wants the business voice there too.

## Dec 20 (evening) — Pictures and sign-in, after Francis's review
- Francis liked the new direction but not the pictures, and said the page felt like a website. Sign-in must be visible as soon as you arrive.
- Sign-in now sits on the first screen, under the headline. The header is just the logo, plus a Sign in button that appears after you scroll and takes you back to the form. The section links (Our companies / Invest / Why us / How it works) are gone. So is the slide-in drawer.
- Why the photos looked weak: most are portrait. The Xtrim set is 1152×2048, and The Blend front and aerial renders are only about 1,000px wide, so stretched full-width on a desktop they went soft. Each photo now sits in a half-width panel beside the text (hero, reel, two ways, how it works), so it stays sharp. Full-width images use only large originals (closet-render-view4-final is 5504px).
- The gantry photo (shop-cnc), the shop-worker photo (it cropped to just legs) and the weaker Blend renders (rear, study, kitchen) are no longer used on the front page.
- Blend renders in use: img/front.jpg and img/aerial.jpg (from Supabase project-media img/front.jpg and img/aerial.jpg). These are the ones to have made photoreal and at higher resolution (landscape 3000px+ would allow full-bleed use).

## Dec 20 (night) — Signed-out page works like an app
- Francis: "it shouldn't just work like a website… more like an app, because people are going to view on the phone"; the green was "too green".
- The signed-out page is now an app shell (`portalGate` in portal.js, `.lx-*` in portal.css):
  - Phone: a slim top bar plus a fixed bottom tab bar (Home, Invest, Why us, How, Sign in), with 48px+ touch targets and safe-area insets.
  - Desktop: a slim fixed top bar with the same tabs and a Sign in button.
  - Screens swap in place with a short slide and fade. There are no page scrolls or reloads; each screen scrolls on its own.
- Screens:
  - Home: the headline and the sign-in form on the first screen, with The Blend front render.
  - Invest: the two ways, no terms.
  - Why us: the scroll-scrubbed reel (Xtrim → Newark shop → FatAtelier), then the facts.
  - How it works: the four steps advance as you scroll, then a "Ready when you are" band.
  - Every Sign in button takes you to the form and focuses the email field.
- Palette: the deep forest green #123B2C is now the main colour for fills, bars, headings and main buttons, across the whole app. The bright #1FAA6B is only a small accent (active tab, progress, key numbers). Teal stays as a touch.
- Add to home screen: manifest.webmanifest, icon-192/512.png, apple-touch-icon.png and theme-color. build.sh copies them.
- Gotcha: index.html styles the `main` element (max-width 1240px), so the app uses a div for its screen container.

## Dec 20 (late night): Signed-in app finished to match the front page
- Tested end to end, desktop and phone (390px): sign-in, Portfolio, Opportunities (rates only after sign-in), Quick Capital and The Blend detail and calculator, "I'm interested", the 6-step tracker (details, questions, documents, funding, active), messages, introductions, owner pipeline/investors/follow-ups/offerings, and the owner's "Preview as investor" walk-through. Every case passes in `tests/ui.test.js`.
- Business voice: every "Francis" in the signed-in app now says "us" or "FatAtelier". The one live database line (Quick Capital "about") was reworded in Supabase to "Xtrim Cabinets is our cabinet brand".
- Same look as the front page: Inter headings (no serif), square edges, real photos on investment cards (Xtrim hero from Cloudinary, The Blend front render) instead of drawings, and the four Portfolio figures 2x2 on phone.
- Contrast: the green "Active" text is darkened to #0D7049 (5.3:1 on its chip). Phone tab buttons are at least 44px.
- New checks in the tests: no Francis on any investor screen, no broken images, no console errors, square edges, Inter headings, phone figures 2x2, thumb-sized tabs.
- Load: the app is ready in about 0.3–0.5 s locally against the mock.

### Still needs Francis
1. The real logo file (SVG or PNG). Until then it's the wave mark plus "FatAtelier | Xtrim Cabinets".
2. Namecheap DNS: CNAME `investors` -> `the-blend-investors.pages.dev`, then add the custom domain in Cloudflare Pages.
3. Make the GitHub repo private (Settings > General > Danger zone > Change visibility).
4. An attorney to check the 506(b) wording on the front page and the Opportunities notices.
5. His word to merge PR #3 and go live.

## Dec 20 (late): Investment calculator on both ways to invest
- Each investment's page has a "Try an amount" card: a slider plus a typed amount, kept in sync.
- Quick Capital (sales share): minimum 0.75% of the amount a month, plus 0.05% of that month's sales per $10,000, up to 1.5% a month. Average sales $82,000/month (2025 sales $984,381 / 12; figure passed on, still to be confirmed against the books); slow $50,000, strong $150,000. $10,000 gives $75 minimum, $116 at average, $100 slow, $150 strong (top rate). Back after 6 months: $10,450 / $10,696 / $10,900. About 9% / 13.9% / 18% a year.
- The Blend: amount in, interest, total back at sale or refinance ($50,000 to $56,000), no monthly payment, the month-18 case, and a line that the sales share doesn't apply.
- Under both: "Estimates only. Sales go up and down month to month, and the signed agreement alone sets your terms."
- Owner: Offerings > Edit has a Calculator section (slider range and step, sales-share on/off, minimum %, sales share %, top rate %, average/slow/strong sales). Saved in `inv_offerings.details.calc`; built-in defaults apply until saved.
- The slider never goes below the offering's minimum ($10K Quick Capital, $25K The Blend), so nobody picks an amount the system would refuse.
- Already-funded investments (e.g. the fixed 12% Quick Capital) keep their signed terms. The calculator only covers new amounts.
- Tests: 13 new terms cases, and screen checks for the slider, typed amount, The Blend, phone and the owner editor.

## Dec 20 (late): Password field fixed for dark mode
- Cause: on a device in dark mode (Windows, phones) the sign-in boxes turned near-black (#181C19) while the typed text and caret stayed near-black (#1B1A17), so nothing showed. That was the "black frame" Francis saw.
- Fix: the sign-in screen is pinned to light colours. Fields are white with dark text, a green caret, a visible frame and a green focus ring. Autofill can't repaint them. A show/hide eye toggle sits inside the password field (48px, with a label for screen readers).
- Tested in Chromium (which Chrome and Edge are built on) in dark and light mode, desktop and phone. Safari's engine isn't installed here, but the fix uses standard CSS plus the -webkit- rules Safari reads. New dark-mode checks are in the tests.

## Dec 20 (late): Quick Capital pays itself off (Francis's payment plan)
- Your money comes back in five payments, starting 60 days after you invest (day 60, 90, 120, 150, 180). Each payment returns an equal fifth of the capital plus interest on what's still owed. The first payment carries two months of interest.
- Interest on what's owed: 0.75% a month minimum, plus 0.05% of the month's sales per $10,000 owed, up to 1.5%. At $82,000 average sales that's 1.16%.
- $10,000: first payment $2,150 at the minimum ($2,232 average), last $2,015. Total back $10,300 at the minimum, $10,464 average, $10,600 at most. That's 9% / 13.9% / 18% a year on what's owed.
- The calculator shows the first-payment date, a payment schedule (date, capital, interest at minimum and average, still owed) and the totals. Owner setting added: "First payment, days after the deposit" (60).
- Funded investments keep their signed terms. The Blend is unchanged.

## Dec 20 (night): Two brands, access switches, Quick Capital limit, intro film
- **After sign-in, two brands side by side.** Xtrim Cabinets (Quick Capital) and FatAtelier (projects: The Blend "Open now", plus a "Coming soon" list). Hero: "Build with us. Get paid as we deliver." Quick Capital wording is the exact sentence asked for. There is no "cash advance" and no shares or ownership language anywhere (a test checks this).
- **Projects are records.** The owner's Offerings screen has "Add a FatAtelier project"; a new one starts as Coming soon and no investor can see it until it's switched on.
- **What each investor sees.** On each person's page, "What they see" has switches for each brand and each offer or project. Row-level security in Supabase enforces them: table `inv_access`, function `inv_can_see()`, The Blend room rows gated too, and interest can't be sent on a hidden or Coming-soon offer. New invites start with everything off. This was checked on the real database inside rolled-back transactions. Dami was given all four switches, so what Dami sees today is unchanged. Not covered: The Blend's stored files (documents in storage) are not yet gated by the switch.
- **Quick Capital limit (owner only).** Table `inv_settings` (owner-only RLS), with qc_limit set to $150,000. The owner home shows money already in, signed but not yet funded, interested, room left, the next 90 days of investor payments, and a warning when taking everyone interested would go over. Moving a deal forward also warns when it would push the total over. Investors never see the limit.
- **Intro film on the public home page** (in code, about 40 s): 7 scenes over the home picture. It plays muted with captions; "Tap for sound" adds a voice (the device's own speech voice) and a soft chord pad made in the browser (no music licence needed). It has Replay and Skip, pauses when the tab is hidden, and loads each image just before it's needed (smaller images on phones). It shows no figures or names.
- **Real Xtrim Cabinets logo.** The company's own file (xtrim-logo-dark-horizontal.png, plus the stacked version) is stored in Cloudinary under `brand/`. It appears on the Xtrim brand card after sign-in, in the public top bar (desktop), and in white on the film's closing card. Note: xtrimcabinets.com isn't reachable from the build session, so Cloudinary fetched the files from that address.
- **FatAtelier hand-drawn mark: not done yet.** fatatelier.com isn't reachable from the build session, and the files couldn't be found another way. The wave mark stays until the file is supplied. Also, a raw copy of the fatatelier.com home page (`brand/fatatelier-home.html`) was saved to Cloudinary while looking for the mark; it hasn't been used and can be deleted.

## Dec 21: One option per screen, Quick Capital rounds, documents after commitment
- **Signed-in navigation, Tesla/Apple direction.** Opportunities now shows two big choices only: Xtrim Cabinets (short-term loan) and FatAtelier (projects). Xtrim goes straight to the Quick Capital screen; FatAtelier opens its project list (The Blend "Open now", others "Coming soon"), then one project per screen. Every screen has a back button and quick-access pills. Each option screen has a photo, one line, one big number, the calculator, and one button; everything else (about, terms, risks, documents, questions) sits folded under "See details". The comparison table and the long brand cards are gone.
- **Quick Capital:** no renewal anywhere (app and stored text); each round ends with its last payment. Investors can start another round while one runs: each round is its own investment with its own deposit date and schedule. Portfolio cards say "Quick Capital · Round N", and the Quick Capital screen lists "Your rounds". Calculator line: "You can start another round at any time; each one pays back on its own schedule." Sales defaults: average $150,000, strong $200,000, slow $82,000 (owner settings). The sales share is still 0.05%: at $150,000 it reaches the 1.5% top rate every month (see the report for the question to Francis).
- **The Blend:** status line "Permits in progress · Construction starts mid-February 2027"; owner setting "Allocation left ($)" shows "Limited allocation · $X left" by the Invest button when set. Stored text now uses the $1.1M sale; land partner shown as $200,000 in all ($100K during construction from the raise, $100K at sale), per the signed JV record. Solar is gone from the headline items.
- **Documents unlock after commitment.** Each document has an owner setting: Off (default), Before they commit, After they commit. Enforced in RLS and the storage policy; "committed" = the investment is at Funding, Active or Paid out. The signed JV (already in private storage) is Off; the design presentation is After. Verified on the real database (rolled back).
- **Dec 21: intro film switched off** at Francis’s request. `FILM_ON=false` in portal.js; set it to true to bring the film back. The home page shows the still picture as before.

## Dec 21, 2026 — Past investors and the staff back office
- **Dami is staff** (members.role `admin`): `is_owner()` now covers owner and admin, so Dami has the full back office. Reversible with `update members set role='investor' where email='damilola.a@xtrimcabinets.com'`.
- **New tables** (migration `inv_past_investors`, file `supabase/migrations/20261221b_past_investors.sql`):
  - `inv_past`: earlier programs (program, brand, amount, rate a month or a year, start date, interest stopped on, status paying/paused/finished/moved, note the investor sees, visible).
  - `inv_payments`: every payment (interest or money back), for past programs or portal investments.
  - `inv_files`: contracts and files in `investor-files/<email>/contracts/`, each with a "they can see it" switch.
- RLS: staff see and edit everything; an investor reads only their own visible rows. Tested on the live DB inside a rolled-back transaction.
- **Investor record → Their account**: Invested, Paid to them, Still owed, Monthly interest; each earlier program opens with the rate, interest earned/paid/owed, left to pay, the payment list, and contracts.
  - Add a payment, or add a run of monthly payments in one go.
  - **Move them over**: creates a Quick Capital or project investment for what's left (papers to sign, or starting now), marks the old program Moved, and switches on access.
  - New tabs: Payments and Contracts & files. **See what they see** opens that investor's own portfolio.
- **Investor portfolio**: "Your earlier investments" card (paid to you, still owed, payments, contract), plus their contracts and files.
- Follow-ups remind staff 5 days before a monthly interest payment is due on a program still paying.
- **Side menu on shorter screens**: the account box (name, view switch, Change password, Sign out) is now pinned at the bottom of the left menu, and only the links scroll. Sign out is always visible and clickable, tested at 1440×900, 1366×768, 1280×650, 1280×560, 1024×600 and 1366×500. On short screens the menu is tighter. The "Questions? Call FatAtelier" box no longer shows on the owner/staff side.
- **Demo investor** in the live DB: "Demo Investor (sample)", demo.investor@example.com, tagged `demo`. Delete it by removing that member; its programs, payments, files and access go with it. Its investments need deleting too: `delete from inv_investments where email='demo.investor@example.com'`.
- **Fix: several Quick Capital rounds at once.** An old database rule allowed only one open investment per person per offer, so a second round failed. Projects still allow one open investment per person; Quick Capital now allows many rounds, with one pending interest at a time. The demo investor has two rounds: $20,000 from Oct 15 and $10,000 from Dec 1.

## Dec 21, 2026 — After going live: simpler Blend room, honest logo, one-screen pages
- **Blend room for investors**: the photo, one line, "Where we are" in six steps, and the latest update. No LLC set-up talk, deal tables or cost breakdown; the owner/staff side keeps all of it.
  - The six steps: Land agreement signed (done, Oct 19, 2026) · First amendment process · LLC agreement · Investors sign their contracts · Building permits issued · Construction phase 1 (starts mid-February 2027).
  - They are stored in the live `records` gates g1–g6; staff click a step's circle to move it on.
- **FatAtelier logo**: the made-up wave mark is gone everywhere; the name is set as a clean wordmark. Upload the real logo to Cloudinary as `brand/fatatelier-logo` (PNG or SVG, transparent) and it replaces the wordmark everywhere automatically. On the dark green menu it is shown in white.
- **Signed-out pages sell two ways in, not one product**: "Quick Capital" and "Property projects" (more on the way). The Blend is no longer named on the public pages.
- **Why us and How it works fit on one screen** with no scrolling, checked at 1440×900, 1366×768, 1280×650, 390×844 and 375×667:
  - the photographs change by themselves;
  - all four steps are in view;
  - "Ready when you are" with Sign in sits on the same screen.

## Rate terms for past programs (Dec 21)
- "Per" box is now "Rate covers": a month, every 3, 4, 6 or 9 months, or a year. Interest is spread evenly over the term's months (14.5% every 6 months = 2.4167% a month) and counted monthly as before.
- A live hint under the box shows the monthly share and amount. Rates show as "14.5% every 6 months (2.4167% a month)".
- Database check widened (migration 20261221d_rate_terms.sql, applied). 178 screen checks pass.
