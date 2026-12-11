// Debug helper: run some scenes against the local stage (no recording, no pacing) and save a
// screenshot after each one to demo-output/<video>/try/.  Usage:
//   DEMO_VIDEO=crew npx tsx scripts/try-scenes.ts cr-01-clock-in cr-02-schedule
import { chromium } from "@playwright/test";
import fs from "node:fs";
import { DEMO_CONFIG } from "../demo.config";
import { VIDEO } from "../e2e/demo/videos";
import { OUT_DIR } from "../e2e/demo/video";
import { flushReport, resetReport } from "../e2e/demo/helpers";

(async () => {
  const ids = process.argv.slice(2);
  const browser = await chromium.launch({ executablePath: process.env.DEMO_CHROMIUM_PATH || undefined });
  const ctx = await browser.newContext({
    viewport: DEMO_CONFIG.viewport, baseURL: `http://127.0.0.1:${DEMO_CONFIG.stagePort}`, timezoneId: DEMO_CONFIG.timezone, locale: "en-CA",
    permissions: ["geolocation"], geolocation: DEMO_CONFIG.geolocation, colorScheme: DEMO_CONFIG.colorScheme,
  });
  const page = await ctx.newPage();
  const dir = `${OUT_DIR}/try`;
  fs.mkdirSync(dir, { recursive: true });
  resetReport();
  await VIDEO.prepare!(page);
  for (const id of ids) {
    const t = Date.now();
    await VIDEO.scenes[id](page);
    await page.screenshot({ path: `${dir}/${id}.png` });
    console.log(`${id}  ${((Date.now() - t) / 1000).toFixed(1)}s`);
  }
  flushReport();
  await browser.close();
})();
