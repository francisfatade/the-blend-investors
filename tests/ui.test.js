// Screen test with Playwright: node tests/ui.test.js [screenshotDir]
// Serves this folder, swaps supabase.js for tests/mock-supabase.js, and walks the investor and owner screens.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), OUT = process.argv[2] || path.join(ROOT, "tests", "shots");
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { ".png": "image/png", ".webmanifest": "application/manifest+json", ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg" };
let fail = 0; const errors = [];
const check = (name, ok) => { if (!ok) fail++; console.log((ok ? "ok   " : "FAIL ") + name); };

async function open(browser, as, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1360, height: 900 } }, opts));
  await ctx.addInitScript(() => { try { localStorage.setItem("fa-hiw", "1"); } catch (_) {} });
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
    if (/^(res\.cloudinary\.com|fonts\.googleapis\.com|fonts\.gstatic\.com)$/.test(u.hostname)) return route.continue();
    if (u.hostname !== "portal.test") return route.abort();
    let p = u.pathname === "/" ? "/index.html" : u.pathname;
    if (p === "/supabase.js") p = "/tests/mock-supabase.js";
    const f = path.join(ROOT, p);
    if (!fs.existsSync(f)) return route.fulfill({ status: 404, body: "" });
    route.fulfill({ status: 200, contentType: TYPES[path.extname(f)] || "application/octet-stream", body: fs.readFileSync(f) });
  });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => errors.push(as + ": " + e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) errors.push(as + " console: " + m.text()); });
  await page.goto("https://portal.test/?as=" + as);
  await page.waitForSelector(as === "out" ? "#gate .lx" : "#main > *");
  return { ctx, page };
}
const shot = (page, name) => page.screenshot({ path: path.join(OUT, name + ".png"), fullPage: true });
const nav = async (page, hash) => { await page.evaluate((h) => go(h), hash); await page.waitForTimeout(150); };
const text = (page) => page.locator("#main").innerText();
const brokenImgs = (page) => page.evaluate(() => [...document.querySelectorAll("#shell img, .sheet img")].filter((i) => i.complete && i.getAttribute("src") && !i.src.startsWith("data:") && i.naturalWidth === 0).map((i) => i.src));
async function investorSweep(page, label) {
  let all = "";
  for (const k of ["portfolio", "opps", "messages", "overview", "docs", "updates"]) { await nav(page, k); await page.waitForTimeout(250); all += await page.locator("#shell").innerText(); }
  await page.waitForTimeout(1500);
  check(`[${label}] Investor screens speak as the business (no Francis)`, !/Francis|Fatade/.test(all));
  const bad = await brokenImgs(page); check(`[${label}] No broken images` + (bad.length ? " " + bad.join(", ") : ""), bad.length === 0);
  check(`[${label}] Square edges on cards and buttons`, await page.locator("#shell .card, #shell .btn, #shell .figs, #shell .invcard, #shell .opp").evaluateAll((els) => els.every((e) => parseFloat(getComputedStyle(e).borderRadius) <= 2)));
  check(`[${label}] Inter headings, no serif`, await page.evaluate(() => !/Newsreader/.test(getComputedStyle(document.querySelector("#topbar h2")).fontFamily)));
}

(async () => {
  const browser = await chromium.launch();

  // ---------- Joseph: active Quick Capital, Blend in progress ----------
  let { ctx, page } = await open(browser, "joseph");
  let t = await text(page);
  check("Joseph lands on Portfolio", (await page.locator("#topbar h2").innerText()).startsWith("Good"));
  check("Portfolio shows funded $20K", /\$20K/.test(t));
  check("Portfolio shows both investments", /Quick Capital/.test(t) && /The Blend/.test(t));
  check("Needs you asks for Blend details", /Add your investor details for The Blend/.test(t));
  check("Unread message counted", /1 new message/.test(t));
  check("Investor nav has no owner pages", !(await page.locator("#nav").innerText()).includes("Pipeline"));
  await shot(page, "01-investor-portfolio");
  await nav(page, "opps"); t = await text(page);
  check("Landing: two big choices only, Xtrim Cabinets and FatAtelier", await page.locator(".choices .choice").count() === 2 && await page.locator(".choice.xtrim").count() === 1 && await page.locator(".choice.fatatelier").count() === 1);
  await page.waitForTimeout(1200);
  check("Xtrim Cabinets shows its real logo", await page.locator(".choice.xtrim img.xlogo").evaluate((i) => i.complete && i.naturalWidth > 0 && /brand\/xtrim-logo-dark-horizontal/.test(i.src)));
  check("Hero: Build with us. Get paid as we deliver.", /Build with us\. Get paid as we deliver\./.test(t));
  check("Landing is short (under 80 words)", t.split(/\s+/).filter(Boolean).length < 80);
  check("Never cash advance, shares or ownership language", !/cash advance|\bshares?\b in|share in the business|equity stake|own a (piece|part)/i.test(t));
  check("Investor never sees the Quick Capital limit", !/Quick Capital limit/.test(t));
  check("Opportunities: private notice", /Private offering, shared with you personally/.test(t));
  await shot(page, "02-investor-opportunities");
  await page.locator(".choice.fatatelier").click(); await page.waitForTimeout(300); t = await text(page);
  check("FatAtelier opens its project list: The Blend Open now, Next project Coming soon", await page.locator(".projrow").count() === 1 && /The Blend/.test(t) && /Open now/.test(t) && /Coming soon/.test(t) && /Next project/.test(t));
  check("Project list shows The Blend's status line", /Permits in progress · Construction starts mid-February 2027/.test(t));
  check("Back button and quick access on the project list", await page.locator(".oppnav .back").count() === 1 && await page.locator(".qpill", { hasText: "Xtrim Cabinets" }).count() === 1);
  await shot(page, "02a-investor-fatatelier-projects");
  await page.locator(".qpill", { hasText: "Xtrim Cabinets" }).click(); await page.waitForTimeout(300); t = await text(page);
  check("Quick access jumps straight to Quick Capital", /Quick Capital/.test(await page.locator(".ohero").innerText()));
  check("Quick Capital reads as working capital for jobs in production", /Short-term working capital for jobs in production\. Your money pays for materials and production up front, and we pay you back as our customers pay us, starting 60 days after you invest\./.test(t));
  check("One key number: $10,300 – $10,600 back on $10,000", /\$10,300 – \$10,600/.test(await page.locator(".keyfig").innerText()));
  check("Never says renew", !/renew/i.test(t + await page.locator("details.more").innerText()));
  check("Calculator: start another round line", /You can start another round at any time; each one pays back on its own schedule\./.test(t));
  check("Details stay folded until asked", await page.locator("details.more").evaluate((d) => !d.open));
  const calcTxt = () => page.locator(".calc").innerText();
  t = await calcTxt();
  check("Pay-down calculator: first payment $2,150 to $2,300", /\$2,150–\$2,300/.test(t));
  check("Pay-down calculator: total back $10,600 at $150,000 average sales, at least $10,300", /\$10,600/.test(t) && /At least \$10,300/.test(t));
  await page.locator("details.calc-more summary").click(); await page.waitForTimeout(150); t = await calcTxt();
  check("Pay-down calculator: schedule has 5 payments of $2,000 capital ending at $0 owed", await page.locator(".calc-sched .cs-row:not(.cs-tot)").count() === 5 && /\$2,000 of your money \+ \$150 interest/.test(t) && /\$2,000 of your money \+ \$15 interest[^\n]*\$0 still owed/.test(t));
  check("Pay-down calculator: schedule fits the card", await page.locator(".calc-sched").evaluate((e) => e.scrollWidth <= e.clientWidth + 1));
  check("Pay-down calculator: slow $82K, average $150K, strong $200K", /slow month \(\$82K\)/.test(t) && /average \(\$150K\)/.test(t) && /strong \(\$200K\)/.test(t));
  check("Calculator carries the estimates line", /Estimates only.*signed agreement alone sets your terms/.test(t));
  await page.locator(".calc-range").fill("50000"); await page.waitForTimeout(100);
  check("Slider moves the typed amount and the numbers", (await page.inputValue("#calc-amt")) === "50,000" && /\$51,500/.test(await calcTxt()));
  await page.fill("#calc-amt", "20000"); await page.waitForTimeout(100);
  check("Typing moves the slider", (await page.locator(".calc-range").inputValue()) === "20000" && /\$20,600/.test(await calcTxt()));
  check("Slider starts at the offering minimum", (await page.locator(".calc-range").getAttribute("min")) === "10000");
  await shot(page, "02b-investor-qc-calculator");
  await page.locator(".oppnav .back").click(); await page.waitForTimeout(250);
  check("Back from Quick Capital returns to the two choices", await page.locator(".choices").count() === 1);
  await page.locator(".choice.fatatelier").click(); await page.waitForTimeout(250);
  await page.locator(".projrow").first().click(); await page.waitForTimeout(250); t = await text(page);
  check("Blend screen: status line and construction start", /Permits in progress · Construction starts mid-February 2027/.test(t));
  check("Blend: one key number, 12% a year", /12% a year/.test(await page.locator(".keyfig").innerText()));
  check("Blend detail: calculator base case $56,000", /\$56,000/.test(t));
  await page.fill("#calc-amt", "100000"); await page.waitForTimeout(100); t = await text(page);
  check("Calculator: $100,000 -> $112,000 and slower $118,000", /\$112,000/.test(t) && /\$118,000/.test(t));
  check("Blend details: documents unlock after you commit", /Project documents unlock after you commit/.test(await page.locator("details.more").textContent()));
  await nav(page, "docs"); await page.waitForTimeout(300); t = await text(page);
  check("Not committed: Documents shows the lock, no JV, no presentation", /Documents unlock after you commit/.test(t) && !/Joint Venture/.test(t) && !/design presentation/.test(t));
  { const c2 = await open(browser, "joseph&committed=1"); await nav(c2.page, "docs"); await c2.page.waitForTimeout(500); const t2 = await text(c2.page);
    check("Committed: the presentation unlocks; the JV stays hidden until switched on", /design presentation/.test(t2) && !/Joint Venture/.test(t2)); await c2.ctx.close(); }
  await nav(page, "opp"); t = await text(page);
  check("Joseph sees 'See your progress' not 'I'm interested' for Blend", /See your progress/.test(t));
  await shot(page, "03-investor-blend-detail");
  await page.getByRole("button", { name: "See your progress" }).click(); await page.waitForTimeout(200); t = await text(page);
  check("Investment flow on step 3 (details)", /Your investor details/.test(t));
  await page.getByRole("button", { name: "Add my details" }).click();
  await page.fill("#d-name", "Joseph Appeah"); await page.fill("#d-addr", "12 Main St, Newark NJ");
  await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(300); t = await text(page);
  check("After details, flow moves to questions", /Investor questions/.test(t));
  await page.getByRole("button", { name: "Answer the questions" }).click();
  await page.locator(".chk input[value=income]").check(); await page.locator("#s-ack").check();
  await page.getByRole("button", { name: "Save answers" }).click(); await page.waitForTimeout(300); t = await text(page);
  check("After questions, flow waits on documents", /Documents/.test(t) && /attorney/.test(t));
  await shot(page, "04-investor-invest-flow");
  await nav(page, "messages"); await page.waitForTimeout(300); t = await text(page);
  check("Messages shows Francis's welcome", /Welcome to the portal, Joseph/.test(t));
  await page.fill("#msg-body", "Thanks, got it."); await page.getByRole("button", { name: "Send", exact: true }).click(); await page.waitForTimeout(300);
  check("Investor can send a message", /Thanks, got it\./.test(await text(page)));
  await shot(page, "05-investor-messages");
  await nav(page, "portfolio");
  await page.getByRole("button", { name: "Introduce someone" }).click();
  await page.fill("#in-name", "Kemi Bello"); await page.fill("#in-email", "kemi@example.com");
  await page.getByRole("button", { name: "Send to FatAtelier" }).click(); await page.waitForTimeout(300);
  check("Introduction saved", await page.evaluate(() => __mockdb.inv_introductions.some((n) => n.name === "Kemi Bello")));
  await nav(page, "overview"); check("The Blend room still renders", /The building, by phase/.test(await text(page)));
  await investorSweep(page, "desktop");
  await ctx.close();

  // ---------- Phone width ----------
  ({ ctx, page } = await open(browser, "joseph", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await shot(page, "06-phone-portfolio");
  await nav(page, "opps"); await shot(page, "07-phone-opportunities");
  check("[phone] Two choices stack, each thumb-friendly", await page.locator(".choice").evaluateAll((cs) => cs.length === 2 && cs.every((c) => c.getBoundingClientRect().height >= 200 && c.getBoundingClientRect().right <= innerWidth + 1)));
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check("No sideways scroll on phone", !overflow);
  await nav(page, "portfolio"); await page.waitForTimeout(200);
  check("[phone] Portfolio figures sit 2 by 2", await page.evaluate(() => getComputedStyle(document.querySelector(".figs.figs4")).gridTemplateColumns.split(" ").length === 2));
  check("[phone] Bottom tab buttons are thumb-sized", await page.locator("#bottom a, #bottom button").evaluateAll((bs) => bs.length >= 4 && bs.every((b) => b.getBoundingClientRect().height >= 44 && b.getBoundingClientRect().width >= 44)));
  await page.evaluate(() => { P.opp = P.offerings.find((o) => o.kind === "quick_capital").id; go("opp"); }); await page.waitForTimeout(300);
  await shot(page, "07d-phone-qc-screen");
  await page.locator("details.calc-more summary").click(); await page.waitForTimeout(150);
  await page.locator(".calc").scrollIntoViewIfNeeded(); await page.locator(".calc").screenshot({ path: path.join(OUT, "07c-phone-qc-calculator.png") });
  check("[phone] Payment schedule fits the screen", await page.locator(".calc-sched").evaluate((e) => e.scrollWidth <= e.clientWidth + 1 && e.getBoundingClientRect().right <= innerWidth));
  check("[phone] Calculator slider is thumb-sized and fits", await page.evaluate(() => { const r = document.querySelector(".calc-range").getBoundingClientRect(); return r.height >= 24 && r.right <= innerWidth; }));
  await nav(page, "messages"); await shot(page, "07b-phone-messages");
  await investorSweep(page, "phone");
  await ctx.close();

  // ---------- Dami: new interest in Quick Capital ----------
  ({ ctx, page } = await open(browser, "dami"));
  await nav(page, "opps");
  await page.evaluate(() => { P.brand = "fatatelier"; go("projects"); }); await page.waitForTimeout(200);
  check("Dami: no project switched on, so Coming soon shows the placeholder", /More projects will open here/.test(await text(page)) && !/Next project/.test(await text(page)));
  await page.evaluate(async () => { __mockdb.inv_access = __mockdb.inv_access.filter((a) => !(a.email === "damilola.a@xtrimcabinets.com" && a.scope === "brand:xtrim")); await pLoad(); go("opps"); }); await page.waitForTimeout(200);
  await page.evaluate(async () => { const keep = __mockdb.inv_access.slice(); __mockdb.inv_access = keep.filter((a) => !(a.email === "damilola.a@xtrimcabinets.com" && a.scope === "the-blend")); __mockdb.inv_investments.forEach((i) => { if (i.email === "damilola.a@xtrimcabinets.com") i.email = "x@x"; }); await pLoad(); render(); window.__keep = keep; }); await page.waitForTimeout(200);
  check("Blend switched off: The Blend room leaves Dami's menu", !/The Blend room/.test(await page.locator("#nav").innerText()));
  await page.evaluate(async () => { __mockdb.inv_access = window.__keep; __mockdb.inv_investments.forEach((i) => { if (i.email === "x@x") i.email = "damilola.a@xtrimcabinets.com"; }); await pLoad(); go("opps"); }); await page.waitForTimeout(200);
  check("Xtrim switched off: Quick Capital disappears for Dami", await page.locator(".choice.xtrim").count() === 0 && await page.locator(".choice.fatatelier").count() === 1);
  await page.evaluate(async () => { __mockdb.inv_access.push({ email: "damilola.a@xtrimcabinets.com", scope: "brand:xtrim" }); await pLoad(); go("opps"); }); await page.waitForTimeout(200);
  await page.locator(".choice.xtrim").click(); await page.waitForTimeout(200);
  await page.locator(".stickybar .btn.bronze").click();
  await page.fill("#is-amt", "5000"); await page.getByRole("button", { name: "Send to FatAtelier" }).click(); await page.waitForTimeout(200);
  check("Below-minimum interest refused", /minimum is \$10,000/.test(await page.locator(".sheet").innerText()));
  await page.fill("#is-amt", "15000"); await page.getByRole("button", { name: "Send to FatAtelier" }).click(); await page.waitForTimeout(400);
  t = await text(page);
  check("Interest creates an investment and opens its tracker", /A call with us/.test(t) && /\$15,000/.test(t));
  await ctx.close();

  // ---------- Owner ----------
  ({ ctx, page } = await open(browser, "owner"));
  t = await text(page);
  check("Owner lands on Overview", (await page.locator("#topbar h2").innerText()) === "Overview");
  t = await text(page);
  check("Owner sees the Quick Capital limit card at $150,000", /Quick Capital limit/.test(t) && (await page.inputValue("#qc-limit")) === "150,000");
  check("Limit card: $20,000 open now and investor payments in the next 90 days", /Open now\s*\$20,000/.test(t) && /Paying investors, next 90 days: \$600/.test(t));
  check("No over-limit warning at $150,000", !/over your/.test(t));
  await page.fill("#qc-limit", "15,000"); await page.getByRole("button", { name: "Save limit" }).click(); await page.waitForTimeout(300);
  check("Lower limit saved and the owner gets the over-limit warning", await page.evaluate(() => __mockdb.inv_settings.find((s) => s.key === "qc_limit").value === 15000) && /over your \$15,000 limit/.test(await text(page)));
  await page.locator(".qc-limit").screenshot({ path: path.join(OUT, "08a-owner-qc-limit.png") });
  await page.fill("#qc-limit", "150,000"); await page.getByRole("button", { name: "Save limit" }).click(); await page.waitForTimeout(300);
  await page.evaluate(() => { P.person = "damilola.a@xtrimcabinets.com"; P.personTab = "timeline"; go("person"); }); await page.waitForTimeout(250);
  check("Investor record has What they see switches", /What they see/.test(await text(page)) && await page.locator(".sw[role=switch]").count() >= 4);
  await page.locator(".sw[role=switch]", { hasText: "The Blend" }).click(); await page.waitForTimeout(300);
  check("Switching The Blend off for Dami removes it", await page.evaluate(() => !__mockdb.inv_access.some((a) => a.email === "damilola.a@xtrimcabinets.com" && a.scope === "the-blend")) && (await page.locator(".sw[role=switch]", { hasText: "The Blend" }).getAttribute("aria-checked")) === "false");
  await page.locator(".sw[role=switch]", { hasText: "The Blend" }).click(); await page.waitForTimeout(300);
  check("And back on", await page.evaluate(() => __mockdb.inv_access.some((a) => a.email === "damilola.a@xtrimcabinets.com" && a.scope === "the-blend")));
  await page.locator(".acc").screenshot({ path: path.join(OUT, "10a-owner-access-switches.png") });
  await nav(page, "offerings");
  await page.getByRole("button", { name: "Add a project" }).click(); await page.fill("#np-name", "Hanford Street lofts");
  await page.getByRole("button", { name: "Add", exact: true }).click(); await page.waitForTimeout(300);
  check("Owner adds a project; it starts as Coming soon and switched off for everyone", await page.evaluate(() => { const o = __mockdb.inv_offerings.find((x) => x.name === "Hanford Street lofts"); return !!o && o.status === "coming_soon" && o.brand === "fatatelier" && !__mockdb.inv_access.some((a) => a.scope === o.id); }));
  await nav(page, "home");
  check("Overview: capital at work $20K", /\$20K/.test(t));
  check("Needs you: follow-up you set", /Send the term sheet/.test(t));
  check("Needs you: unanswered message", /Reply to Joseph Appeah about The Blend/.test(t));
  check("Needs you: call Dami (2 days)", /Call Dami Afolabi about The Blend/.test(t));
  check("Needs you: introduction to review", /introduction of Ada Okafor/.test(t));
  check("Needs you: Dami not seen in 30+ days", /hasn’t opened the portal/.test(t));
  await shot(page, "08-owner-overview");
  await nav(page, "pipeline"); t = await text(page);
  check("Pipeline has all seven columns", ["Introduced", "Invited", "Interested", "Call done", "Docs out", "Funding", "Active"].every((c) => t.includes(c)));
  await shot(page, "09-owner-pipeline");
  await page.locator(".bcard select").first().selectOption("call_done"); await page.waitForTimeout(300);
  check("Moving a card changes the stage", await page.evaluate(() => __mockdb.inv_investments.find((i) => i.id === "i3").stage === "call_done"));
  await page.locator(".bcard select").filter({ hasText: "Move to" }).nth(0).selectOption("funding"); await page.waitForTimeout(300);
  check("Moving to Funding asks for wire instructions first", await page.locator(".sheet").count() === 1 && /Wire instructions/.test(await page.locator(".sheet").innerText()));
  await page.fill("#is-wire", "Bank: Test Bank\nAccount: The Blend LLC"); await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(300);
  await nav(page, "investors"); t = await text(page);
  check("Investors list", /Joseph Appeah/.test(t) && /Dami Afolabi/.test(t));
  await page.getByRole("button", { name: "Open" }).last().click(); await page.waitForTimeout(200); t = await text(page);
  check("Investor record with timeline and actions", /Log a call/.test(t) && /Timeline/.test(t));
  await page.getByRole("button", { name: "Log a call" }).click(); await page.fill("#t-body", "Talked about The Blend permit timing.");
  await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(300);
  check("Call logged on timeline", /Talked about The Blend permit timing/.test(await text(page)));
  await page.keyboard.press("Escape");
  await shot(page, "10-owner-investor-record");
  await nav(page, "followups"); t = await text(page);
  check("Follow-ups page lists the rules", /Form D filing/.test(t) && /Due now/.test(t));
  await nav(page, "offerings");
  await page.getByRole("button", { name: "Edit" }).first().click(); await page.waitForTimeout(100);
  check("Offering editor opens", /Rate, % a year/.test(await page.locator(".sheet").innerText()));
  check("Offering editor has the calculator settings", /Average monthly sales/.test(await page.locator(".sheet").innerText()) && /Sales share, % of the month/.test(await page.locator(".sheet").innerText()));
  await page.locator(".sheet label:has-text('Average monthly sales') input").fill("100,000");
  await page.getByRole("button", { name: "Save", exact: true }).click(); await page.waitForTimeout(300);
  check("Owner can change the sales figure", await page.evaluate(() => __mockdb.inv_offerings.find((o) => o.kind === "quick_capital").details.calc.sales_avg === 100000));
  await page.getByRole("button", { name: "Edit" }).first().click(); await page.waitForTimeout(100);
  await page.keyboard.press("Escape");
  await shot(page, "11-owner-offerings");
  await nav(page, "messages"); t = await text(page);
  check("Owner inbox shows Joseph's question", /second mortgage optional/.test(t));
  await page.getByRole("button", { name: "Preview as investor" }).count();
  await nav(page, "offerings"); await page.getByRole("button", { name: "Preview as investor" }).last().click(); await page.waitForTimeout(200);
  check("Preview as investor shows the Blend detail", /Invest|Not taking interest now/.test(await page.locator(".stickybar").innerText()));
  check("Investor view shows the 'nothing is saved' bar", await page.locator(".previewbar").count() === 1);
  await page.locator(".previewbar button").click(); await page.waitForTimeout(200);
  check("Owner Home offers the investor walk-through", /See exactly what an investor sees/.test(await text(page)));
  await page.getByRole("button", { name: "Walk the invest steps" }).click(); await page.waitForTimeout(250);
  check("Walk-through opens Opportunities in investor view", /Choose how to invest|Two ways/i.test(await text(page)) && await page.locator(".previewbar").count() === 1);
  await page.evaluate(() => { P.opp = "the-blend"; go("opp"); }); await page.waitForTimeout(200);
  await page.locator(".stickybar .btn.bronze").first().click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: "Send to FatAtelier" }).click(); await page.waitForTimeout(300);
  t = await text(page);
  check("Sample walk-through starts at step 1 without saving", /Sample walk-through/.test(t) && /Step 1 of 6/.test(t));
  for (let k = 0; k < 4; k++) { await page.getByRole("button", { name: "Next step →" }).click(); await page.waitForTimeout(120); }
  t = await text(page);
  check("Sample reaches Funding with the safety note", !/\bnull\b/.test(t) && /Step 5 of 6/.test(t) && /never changes bank details by email/.test(t));
  await page.waitForTimeout(1200); await shot(page, "12-owner-sample-funding");
  await page.getByRole("button", { name: "Next step →" }).click(); await page.waitForTimeout(150);
  check("Sample ends Active with earnings", /Step 6 of 6/.test(await text(page)) && /Earned to date/.test(await text(page)));
  await page.locator(".previewbar button").click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: "Play “How it works”" }).click(); await page.waitForTimeout(1800);
  check("How it works plays an animated scene", await page.locator(".sheet .hx-stage img").count() >= 1 && /01 \/ 07/.test(await page.locator(".sheet").innerText()));
  await page.locator(".sheet").screenshot({ path: path.join(OUT, "13-how-it-works-1.png") });
  await page.mouse.move(5, 5); await page.waitForTimeout(7000);
  check("How it works advances on its own", /02 \/ 07/.test(await page.locator(".sheet").innerText()));
  await page.waitForTimeout(1600); await page.locator(".sheet").screenshot({ path: path.join(OUT, "14-how-it-works-2.png") });
  await page.getByRole("button", { name: "Next" }).click(); await page.waitForTimeout(1800);
  await page.locator(".sheet").screenshot({ path: path.join(OUT, "15-how-it-works-3.png") });
  await page.keyboard.press("Escape");
  await shot(page, "16-owner-home");
  await ctx.close();

  // ---------- Signed out: the app shell ----------
  for (const [label, opts] of [["desktop", {}], ["phone", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    ({ ctx, page } = await open(browser, "out", opts));
    const P = label === "phone";
    const tab = async (k) => { await page.locator(P ? `.lx-tabbar button[data-tab="${k}"]` : `.lx-toptabs button[data-tab="${k}"]`).click(); await page.waitForTimeout(700); };
    const scr = (k) => page.locator(`.lx-screen[data-tab="${k}"]`);
    const scrollIn = async (k, frac) => { await scr(k).evaluate((el, f) => { const pin = el.querySelector(".lx-reel, .lx-how"); const len = f >= 1 ? el.scrollHeight : pin.offsetHeight - el.clientHeight; el.scrollTo(0, len * f); }, frac); await page.waitForTimeout(1300); };
    await page.waitForTimeout(2400);
    check(`[${label}] Sign-in form is on the first screen`, await page.locator("#g-email").isVisible() && await page.locator("#g-email").evaluate((e) => e.getBoundingClientRect().bottom <= innerHeight));
    const h1 = (await page.locator("#gate h1").textContent()).replace(/\s+/g, " ");
    check(`[${label}] Headline`, /Invest with the team that\s?designs it, makes it\s?and builds it\./.test(h1));
    check(`[${label}] App bar is fixed (no page scroll)`, await page.locator("#gate").evaluate((g) => g.scrollHeight <= g.clientHeight + 1) && await page.locator(P ? ".lx-tabbar" : ".lx-top").isVisible());
    if (P) check("[phone] Bottom tab bar with thumb-sized buttons", await page.locator(".lx-tabbar button").evaluateAll((bs) => bs.length === 5 && bs.every((b) => b.getBoundingClientRect().height >= 44)));
    await shot(page, `20-${label}-home`);
    check(`[${label}] Intro film is switched off: home picture shows, no film`, await page.locator(".fm").count() === 0 && await page.locator(".lx-home-photo.filming").count() === 0 && await page.locator(".lx-home-photo > img").isVisible());
    if (await page.evaluate(() => FILM_ON)) {
    // ---- intro film ----
    check(`[${label}] Intro film autoplays muted over the picture`, await page.locator(".lx-home-photo .fm").count() === 1 && await page.locator(".fm-l.on").count() === 1 && await page.locator(".fm-sound").getAttribute("aria-pressed") === "false" && /Tap for sound/.test(await page.locator(".fm-sound").innerText()));
    if (!P) check(`[desktop] Top bar shows the Xtrim Cabinets logo`, await page.locator(".lx-top .lx-logo img.xlogo").evaluate((i) => i.complete && i.naturalWidth > 0));
    check(`[${label}] Film closing card carries the Xtrim Cabinets logo`, await page.locator(".fm-end img.xlogo").count() === 1);
    check(`[${label}] Film opens on the shop with a caption`, /Kitchens, vanities and closets/.test(await page.locator(".fm-cap").innerText()));
    const film = await page.evaluate(() => ({ total: window.__film.total, caps: FILM.map((f) => f.cap + " " + f.vo).join(" ") }));
    check(`[${label}] Film runs 30 to 45 seconds (${film.total.toFixed(1)}s)`, film.total >= 30 && film.total <= 45);
    check(`[${label}] Film shows no money, rates or names`, !/\$|%|\d+\s*(percent|month)|Francis|Fatade|cash advance|shares|ownership|equity/i.test(film.caps));
    check(`[${label}] Film covers shop, drawing to keys, two ways, invitation`, /shop/i.test(film.caps) && /first drawing/i.test(film.caps) && /keys/i.test(film.caps) && /two ways to invest/i.test(film.caps) && /invitation only/i.test(film.caps));
    const fb = await page.locator(".lx-home-photo").boundingBox();
    const ctl = await page.locator(".fm-ctrl .fm-btn").evaluateAll((bs) => bs.map((b) => { const r = b.getBoundingClientRect(); return [r.top, r.bottom, r.left, r.right, r.height]; }));
    check(`[${label}] Film controls fit inside the picture and are thumb-sized`, ctl.length === 3 && ctl.every(([t, b, l, r, hh]) => t >= fb.y - 1 && b <= fb.y + fb.height + 1 && l >= fb.x - 1 && r <= fb.x + fb.width + 1 && hh >= 44));
    await page.waitForTimeout(6000);
    check(`[${label}] Film moves on to the next scene`, /Newark shop/.test(await page.locator(".fm-cap").innerText()));
    await shot(page, `20b-${label}-film`);
    await page.locator(".fm-sound").click();
    check(`[${label}] Tap for sound turns sound on`, await page.locator(".fm-sound").getAttribute("aria-pressed") === "true");
    await page.locator(".fm-sound").click();
    await page.locator(".fm-ctrl .fm-btn", { hasText: "Skip" }).click(); await page.waitForTimeout(900);
    check(`[${label}] Skip ends the film and shows the photo`, await page.locator(".fm.ended").count() === 1 && parseFloat(await page.locator(".lx-home-photo > img").evaluate((e) => getComputedStyle(e).opacity)) > 0.9 && !(await page.locator(".fm-ctrl .fm-btn", { hasText: "Skip" }).isVisible()));
    await shot(page, `20c-${label}-film-ended`);
    await page.locator(".fm-ctrl .fm-btn", { hasText: "Replay" }).click(); await page.waitForTimeout(400);
    check(`[${label}] Replay starts the film again`, await page.locator(".fm.ended").count() === 0 && /Kitchens/.test(await page.locator(".fm-cap").innerText()));
    await page.locator(".fm-ctrl .fm-btn", { hasText: "Skip" }).click(); await page.waitForTimeout(300);
    }
    if (label === "desktop") {
      const [px, fx] = await page.evaluate(() => [document.querySelector(".lx-home-photo").getBoundingClientRect().x, document.querySelector("#g-email").getBoundingClientRect().x]);
      check(`[${label}] Picture on the left, sign-in on the right`, px < fx);
    } else {
      const [py, fy] = await page.evaluate(() => [document.querySelector(".lx-home-photo").getBoundingClientRect().y, document.querySelector("#g-email").getBoundingClientRect().y]);
      check(`[${label}] Picture on top, sign-in below`, py < fy);
    }
    await tab("invest"); await shot(page, `21-${label}-invest`);
    check(`[${label}] Invest screen swaps in place`, await scr("invest").isVisible() && !(await scr("home").isVisible()));
    let t = await scr("invest").innerText();
    check(`[${label}] Both ways, no terms`, /Quick Capital/i.test(t) && /The Blend, Newark/i.test(t) && /Paid every month/i.test(t) && /12 months/.test(t) && !/\d+(\.\d+)?%|\$\s?\d|minimum/i.test(t));
    await tab("why"); await page.waitForTimeout(600); await shot(page, `22-${label}-why`);
    const op = async (i) => parseFloat(await page.locator("#gate .lx-frame").nth(i).evaluate((e) => getComputedStyle(e).opacity));
    await scrollIn("why", 0.55); await shot(page, `23-${label}-why-shop`);
    check(`[${label}] Scrolling scrubs Why us to the shop`, /newark shop/i.test(await page.locator("#gate .lx-cap.on").innerText()) && (await op(4)) + (await op(5)) + (await op(6)) > 0.5);
    await scrollIn("why", 0.95); await shot(page, `24-${label}-why-blend`);
    check(`[${label}] Reel reaches FatAtelier`, /FatAtelier/i.test(await page.locator("#gate .lx-cap.on").innerText()));
    await scrollIn("why", 1); await page.waitForTimeout(1200); await shot(page, `25-${label}-why-facts`);
    t = await scr("why").innerText();
    check(`[${label}] Why us facts`, /115 Hanford St/.test(t) && /RIMOWA/.test(t) && /AIA/.test(t));
    await scrollIn("why", 0.1);
    check(`[${label}] Scrolling back reverses the reel`, /Xtrim/i.test(await page.locator("#gate .lx-cap.on").innerText()));
    await tab("how"); await shot(page, `26-${label}-how-1`);
    await scrollIn("how", 0.9);
    check(`[${label}] How it works advances with the scroll`, /You get paid/.test(await page.locator("#gate .lx-steps li.on").innerText()));
    await shot(page, `27-${label}-how-4`);
    t = await page.locator("#gate").innerText() + await page.locator("#gate").innerHTML();
    check(`[${label}] Never says "friends and family"`, !/friends\s*(and|&)\s*family|family\s*(and|&)\s*friends/i.test(t));
    check(`[${label}] Speaks as the business, no phone number`, !/Francis|Fatade/.test(await page.locator("#gate").innerText()) && !/\(\d{3}\)\s?\d{3}-\d{4}|tel:/.test(t));
    check(`[${label}] Square edges`, await page.locator("#gate .lx-btn, #gate .lx-way, #gate .lx-why-i, #gate .lx-tb").evaluateAll((els) => els.every((e) => parseFloat(getComputedStyle(e).borderRadius) <= 2)));
    check(`[${label}] Cloudinary photographs, no gantry or weak renders`, await page.locator("#gate img[src*='res.cloudinary.com/veez5nrw']").count() >= 8 && await page.locator("#gate img[src*='shop-cnc'], #gate img[src*='img/study'], #gate img[src*='img/rear'], #gate img[src*='render-101']").count() === 0);
    await page.locator(P ? ".lx-tabbar .lx-tb.sign" : ".lx-topsign").click(); await page.waitForTimeout(900);
    check(`[${label}] Sign in from any screen goes to the form`, await scr("home").isVisible() && await page.evaluate(() => document.activeElement && document.activeElement.id === "g-email"));
    await page.getByRole("button", { name: "Email me a sign-in link instead" }).click(); await page.waitForTimeout(400);
    check(`[${label}] Email-link mode keeps the app`, await page.locator("#gate .lx").count() === 1 && await page.locator("#gate #g-email").count() === 1 && await scr("home").isVisible());
    check(`[${label}] No sideways scroll`, await page.evaluate(() => [...document.querySelectorAll(".lx-screen.on")].every((s) => s.scrollWidth <= s.clientWidth + 1)));
    await ctx.close();
  }
  // ---------- Sign-in fields stay readable in the device's dark mode (Windows/phone) ----------
  for (const [label, opts] of [["desktop dark", { colorScheme: "dark" }], ["phone dark", { colorScheme: "dark", viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    ({ ctx, page } = await open(browser, "out", opts));
    await page.fill("#g-email", "you@example.com"); await page.click("#g-pass"); await page.keyboard.type("123456");
    const s = await page.evaluate(() => { const c = (x) => x.match(/\d+/g).slice(0, 3).map(Number); const L = (r) => { const v = r.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
      const e = getComputedStyle(document.getElementById("g-pass")); const a = L(c(e.backgroundColor)), b = L(c(e.webkitTextFillColor || e.color)), k = L(c(e.caretColor)), d = L(c(e.borderTopColor));
      const r = (x, y) => (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); return { text: r(a, b), caret: r(a, k), border: r(a, d) }; });
    check(`[${label}] Password dots, caret and frame are visible (contrast ${s.text.toFixed(1)}/${s.caret.toFixed(1)}/${s.border.toFixed(1)})`, s.text >= 7 && s.caret >= 4.5 && s.border >= 3);
    await page.locator(".pw-eye").click();
    check(`[${label}] Eye button shows the password`, (await page.getAttribute("#g-pass", "type")) === "text" && (await page.getAttribute(".pw-eye", "aria-label")) === "Hide password");
    check(`[${label}] Eye button is thumb-sized`, await page.locator(".pw-eye").evaluate((b) => b.getBoundingClientRect().width >= 44 && b.getBoundingClientRect().height >= 44));
    await ctx.close();
  }
  check("Web app manifest is linked", /rel="manifest"/.test(fs.readFileSync(path.join(ROOT, "index.html"), "utf8")) && JSON.parse(fs.readFileSync(path.join(ROOT, "manifest.webmanifest"), "utf8")).display === "standalone");

  await browser.close();
  if (errors.length) { fail += errors.length; console.log("\nPage errors:\n" + errors.join("\n")); }
  console.log(fail ? `\n${fail} failed` : "\nAll screen checks pass");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
