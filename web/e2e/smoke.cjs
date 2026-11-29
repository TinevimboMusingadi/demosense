// End-to-end smoke test of the main member flow against a running stack.
//   BASE_URL=http://localhost:3000 node e2e/smoke.cjs   (needs the `playwright` package: npm i -g playwright)
// Requires the API (seeded) and the web app to be running.
// eslint-disable-next-line @typescript-eslint/no-require-imports -- plain Node script, resolves the globally installed playwright
const { chromium } = require("playwright");

const BASE = process.env.BASE_URL ?? "http://localhost:3000";
const stamp = Date.now();
const step = (msg) => console.log(`✓ ${msg}`);

(async () => {
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(String(e)));

try {
  // 1. Register
  await page.goto(`${BASE}/register`);
  await page.fill("#name", "Smoke Tester");
  await page.fill("#remail", `smoke${stamp}@example.org`);
  await page.fill("#rpw", "smoketest123");
  await page.selectOption("#county", "06019");
  await page.click("button:has-text('Create account')");
  await page.waitForURL(/\/settings/);
  step("registered a new member");

  // 2. File a condition report
  await page.goto(`${BASE}/submit?type=CONDITION_REPORT`);
  await page.waitForSelector("#community option", { state: "attached" });
  await page.selectOption("#community", "fresno-county-young-democrats");
  const title = `Smoke test: bus routes cut ${stamp}`;
  await page.fill("#title", title);
  await page.fill("#body", "Three routes were cut this week; kids are walking on the highway shoulder.");
  await page.selectOption("#f-severity", "high");
  await page.fill("#f-affected_people", "120");
  await page.click("button:has-text('Schools')");
  await page.click("button:has-text('Post'):not(:has-text('Create'))");
  await page.waitForURL(/\/post\/\d+/);
  await page.waitForSelector(`h1:has-text("${title}")`);
  step("filed a condition report");

  // 3. Comment on it
  await page.fill("textarea[aria-label='Comment']", "Same thing in our district.");
  await page.click("button:has-text('Comment')");
  await page.waitForSelector("text=Same thing in our district.");
  await page.waitForSelector("h2:has-text('1 comment')");
  step("commented");

  // 3b. Delete own comment: text is hidden, thread stays
  page.once("dialog", (d) => d.accept());
  await page.getByLabel("Delete comment").click();
  await page.waitForSelector("text=[deleted]");
  step("deleted own comment");

  // 4. Vote on a post in the feed
  await page.goto(`${BASE}/?sort=new`);
  const firstCard = page.locator("article").nth(1);
  const before = Number(await firstCard.locator("span.font-mono").first().innerText());
  await firstCard.getByLabel("Upvote").click();
  await page.waitForTimeout(500);
  const after = Number(await firstCard.locator("span.font-mono").first().innerText());
  if (after !== before + 1) throw new Error(`vote did not register (${before} -> ${after})`);
  step("upvoted a post");

  // 5. Answer a survey and see results
  await page.goto(`${BASE}/surveys`);
  await page.locator("a[href^='/surveys/']").first().click();
  await page.waitForSelector("section h2");
  const firstChoice = page.locator("section").first().locator("button[aria-pressed]").first();
  await firstChoice.click();
  await page.click("button:has-text('Submit answers')");
  await page.waitForSelector("text=/\\d+%/");
  step("answered a survey and saw rolled-up results");

  // 6. Dashboard renders KPIs, map, brief
  await page.goto(`${BASE}/dashboard`);
  await page.waitForSelector("text=Condition reports");
  const counties = await page.locator("svg[aria-label^='California counties'] path").count();
  if (counties !== 58) throw new Error(`expected 58 counties on the map, got ${counties}`);
  await page.waitForSelector("text=Bottom line");
  await page.waitForSelector("text=/Most active clubs/");
  step("dashboard shows KPIs, 58-county map, morning brief and club leaderboard");

  if (errors.length) throw new Error(`page errors: ${errors.join("\n")}`);
  console.log("\nAll smoke checks passed.");
} catch (e) {
  await page.screenshot({ path: "e2e-failure.png", fullPage: true });
  console.error(`✗ ${e.message}\n(screenshot: e2e-failure.png)`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
})();
