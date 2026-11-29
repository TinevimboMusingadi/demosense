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
