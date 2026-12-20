// Screen test with Playwright: node tests/ui.test.js [screenshotDir]
// Serves this folder, swaps supabase.js for tests/mock-supabase.js, and walks the investor and owner screens.
const { chromium } = require("playwright");
const fs = require("fs"), path = require("path");
const ROOT = path.resolve(__dirname, ".."), OUT = process.argv[2] || path.join(ROOT, "tests", "shots");
fs.mkdirSync(OUT, { recursive: true });
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".jpg": "image/jpeg" };
let fail = 0; const errors = [];
const check = (name, ok) => { if (!ok) fail++; console.log((ok ? "ok   " : "FAIL ") + name); };

async function open(browser, as, opts = {}) {
  const ctx = await browser.newContext(Object.assign({ viewport: { width: 1360, height: 900 } }, opts));
  await ctx.addInitScript(() => { try { localStorage.setItem("fa-hiw", "1"); } catch (_) {} });
  await ctx.route("**/*", (route) => {
    const u = new URL(route.request().url());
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
  check("Opportunities: two ways, in dollars", /\$10,000 pays \$100 every month/.test(t) && /\$10,000 becomes \$11,200 at sale/.test(t));
  check("Opportunities: private notice", /Private offering, shared with you personally/.test(t));
  check("Why band hidden from investors until attorney reviewed", !/Why invest with FatAtelier/.test(t));
  check("Comparison table present", /US best 1-year CD/.test(t));
  await shot(page, "02-investor-opportunities");
  await page.getByRole("button", { name: "See details" }).nth(1).click(); await page.waitForTimeout(200); t = await text(page);
  check("Blend detail: four numbers", /\$600K/.test(t) && /\$25K/.test(t) && /12% a year/.test(t) && /12 months/.test(t));
  check("Blend detail: calculator base case $56,000", /\$56,000/.test(t));
  await page.fill("#calc-amt", "100000"); await page.waitForTimeout(100); t = await text(page);
  check("Calculator: $100,000 -> $112,000 and slower $118,000", /\$112,000/.test(t) && /\$118,000/.test(t));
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
  await page.getByRole("button", { name: "Send to Francis" }).click(); await page.waitForTimeout(300);
  check("Introduction saved", await page.evaluate(() => __mockdb.inv_introductions.some((n) => n.name === "Kemi Bello")));
  await nav(page, "overview"); check("The Blend room still renders", /The building, by phase/.test(await text(page)));
  await ctx.close();

  // ---------- Phone width ----------
  ({ ctx, page } = await open(browser, "joseph", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await shot(page, "06-phone-portfolio");
  await nav(page, "opps"); await shot(page, "07-phone-opportunities");
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  check("No sideways scroll on phone", !overflow);
  await ctx.close();

  // ---------- Dami: new interest in Quick Capital ----------
  ({ ctx, page } = await open(browser, "dami"));
  await nav(page, "opps");
  await page.getByRole("button", { name: "See details" }).first().click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: "I’m interested" }).click();
  await page.fill("#is-amt", "5000"); await page.getByRole("button", { name: "Send to Francis" }).click(); await page.waitForTimeout(200);
  check("Below-minimum interest refused", /minimum is \$10,000/.test(await page.locator(".sheet").innerText()));
  await page.fill("#is-amt", "15000"); await page.getByRole("button", { name: "Send to Francis" }).click(); await page.waitForTimeout(400);
  t = await text(page);
  check("Interest creates an investment and opens its tracker", /A call with Francis/.test(t) && /\$15,000/.test(t));
  await ctx.close();

  // ---------- Owner ----------
  ({ ctx, page } = await open(browser, "owner"));
  t = await text(page);
  check("Owner lands on Overview", (await page.locator("#topbar h2").innerText()) === "Overview");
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
  await page.keyboard.press("Escape");
  await shot(page, "11-owner-offerings");
  await nav(page, "messages"); t = await text(page);
  check("Owner inbox shows Joseph's question", /second mortgage optional/.test(t));
  await page.getByRole("button", { name: "Preview as investor" }).count();
  await nav(page, "offerings"); await page.getByRole("button", { name: "Preview as investor" }).last().click(); await page.waitForTimeout(200);
  check("Preview as investor shows the Blend detail", /I’m interested|Not taking interest now/.test(await text(page)));
  check("Investor view shows the 'nothing is saved' bar", await page.locator(".previewbar").count() === 1);
  await page.locator(".previewbar button").click(); await page.waitForTimeout(200);
  check("Owner Home offers the investor walk-through", /See exactly what an investor sees/.test(await text(page)));
  await page.getByRole("button", { name: "Walk the invest steps" }).click(); await page.waitForTimeout(250);
  check("Walk-through opens Opportunities in investor view", /Choose how to invest|Two ways/i.test(await text(page)) && await page.locator(".previewbar").count() === 1);
  await page.evaluate(() => { P.opp = "the-blend"; go("opp"); }); await page.waitForTimeout(200);
  await page.locator(".stickybar .btn.bronze, button:has-text('I’m interested')").first().click(); await page.waitForTimeout(200);
  await page.getByRole("button", { name: "Send to Francis" }).click(); await page.waitForTimeout(300);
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

  // ---------- Signed out: the front page ----------
  ({ ctx, page } = await open(browser, "out"));
  t = await page.locator("#gate").innerText();
  check("Signed-out page tells the story", /One team designs it,\s*makes it\s*and builds it\./.test(await page.locator("#gate h1").textContent().then(x=>x.replace(/,/g,", ").replace(/it(?=and)/,"it ").replace(/\s+/g," "))) && /drawing board/.test(t) && /Newark shop|Newark/.test(t));
  check("Signed-out page uses the real renders", await page.locator("#gate img[src^='img/']").count() >= 8);
  check("Signed-out page carries the FatAtelier mark", await page.locator("#gate .lx-nav .lx-logo svg").count() === 1);
  check("Signed-out page shows both ways to invest", /Quick Capital/i.test(t) && /Fund The Blend/.test(t));
  check("Signed-out page shows no rates or minimums", !/12%|\$10,000|\$25,000|minimum/i.test(t));
  check("Signed-out page has the sign-in form", await page.locator("#gate #g-email").count() === 1 && await page.locator("#gate #g-pass").count() === 1);
  check("Sign-in drawer starts closed", !(await page.locator("#gate .lx").getAttribute("class")).includes("signin"));
  await page.waitForTimeout(2200); await shot(page, "17-signed-out-desktop");
  await page.locator("#gate .lx-story").scrollIntoViewIfNeeded(); await page.locator("#gate").evaluate((g) => g.scrollBy(0, 200)); await page.waitForTimeout(1600);
  await shot(page, "17b-story-1");
  const ch = page.locator("#gate .lx-ch").nth(2); await ch.evaluate((el) => el.scrollIntoView({ block: "center" })); await page.waitForTimeout(1800);
  check("Story picture follows the chapter", await page.locator("#gate .lx-shot.on").count() === 1 && await page.locator("#gate .lx-shot").nth(2).evaluate((e) => e.classList.contains("on")));
  await shot(page, "17c-story-3");
  await page.locator("#gate .lx-ch").nth(4).evaluate((el) => el.scrollIntoView({ block: "center" })); await page.waitForTimeout(2600);
  await shot(page, "17d-story-5");
  await page.locator("#gate #lx-ways").evaluate((el) => el.scrollIntoView()); await page.waitForTimeout(1500);
  await shot(page, "17e-ways");
  await page.locator(".lx-nav .lx-btn").click(); await page.waitForTimeout(800);
  check("Sign in opens the drawer", (await page.locator("#gate .lx").getAttribute("class")).includes("signin") && await page.locator("#g-email").isVisible());
  await shot(page, "17f-signin");
  await page.keyboard.press("Escape"); await page.waitForTimeout(700);
  check("Escape closes the drawer", !(await page.locator("#gate .lx").getAttribute("class")).includes("signin"));
  await page.locator("#gate").evaluate((g) => g.scrollTo(0, 99999)); await page.waitForTimeout(1500);
  await page.locator("#gate").screenshot({ path: path.join(OUT, "18-signed-out-lower.png") });
  await ctx.close();
  ({ ctx, page } = await open(browser, "out", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }));
  await page.waitForTimeout(2200); await shot(page, "19-signed-out-phone");
  check("No sideways scroll on the phone front page", await page.locator("#gate").evaluate((g) => g.scrollWidth <= g.clientWidth + 1));
  await page.locator("#gate .lx-ch").nth(1).evaluate((el) => el.scrollIntoView({ block: "start" })); await page.waitForTimeout(1400); await shot(page, "19b-phone-story");
  await page.locator(".lx-nav .lx-btn").click(); await page.waitForTimeout(800); await shot(page, "19c-phone-signin");
  await page.getByRole("button", { name: "Email me a sign-in link instead" }).click(); await page.waitForTimeout(300);
  check("Switching to the email link keeps the front page and drawer", await page.locator("#gate .lx.signin").count() === 1 && await page.locator("#gate #g-email").count() === 1);
  await shot(page, "19d-phone-link");
  await ctx.close();

  await browser.close();
  if (errors.length) { fail += errors.length; console.log("\nPage errors:\n" + errors.join("\n")); }
  console.log(fail ? `\n${fail} failed` : "\nAll screen checks pass");
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
