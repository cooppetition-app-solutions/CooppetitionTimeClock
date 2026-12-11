import type { Locator, Page } from "@playwright/test";
import fs from "node:fs";
import { OUT_DIR } from "./video";

/**
 * Voice pacing. The spec sets a per-scene factor (learned from the narration's length, see
 * demo-record.spec.ts) that stretches the deliberate waits — pause, longPause, spotlight — so a
 * scene with a long voice-over gets a longer, still-moving picture. Navigation and loading
 * are never scaled.
 */
let paceFactor = 1;
export const setPace = (factor: number) => { paceFactor = factor; };
export const paced = (ms: number) => Math.round(ms * paceFactor);

/** A human needs ~1.5s to register a state change Playwright makes in 40ms. */
export const pause = (page: Page, ms = 1500) => page.waitForTimeout(paced(ms));
export const longPause = (page: Page, ms = 3000) => page.waitForTimeout(paced(ms));

/** Wait for a loading indicator to go away — never a fixed sleep. */
export async function waitGone(target: Locator, timeout = 90_000) {
  await target.first().waitFor({ state: "hidden", timeout }).catch(() => {});
}

/** Move the mouse to an element before clicking, so the viewer sees intent. */
export async function glideClick(page: Page, target: Locator, opts: { pauseAfter?: number } = {}) {
  const el = target.first();
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  if (box) {
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 18 });
    await page.waitForTimeout(250);
  }
  await el.click();
  await page.waitForTimeout(opts.pauseAfter ?? 900);
}

/** Type like a person (readable on video), not like a robot. */
export async function typeSlowly(target: Locator, text: string, delay = 45) {
  const el = target.first();
  await el.click();
  await el.fill("");
  await el.pressSequentially(text, { delay });
}

/**
 * Smoothly scroll a container (or the page) by a fraction of its scroll height.
 * Prefer a data-demo-scroll="true" hook on the real scrollable panel.
 */
export async function smoothScroll(page: Page, selector: string | null, fraction = 1 / 3, ms = 1600) {
  await page.evaluate(
    async ({ selector, fraction, ms }) => {
      const el = (selector && document.querySelector(selector)) || document.scrollingElement!;
      const startTop = el.scrollTop;
      const delta = (el.scrollHeight - el.clientHeight) * fraction;
      const t0 = performance.now();
      await new Promise<void>((done) => {
        const tick = (now: number) => {
          const p = Math.min(1, (now - t0) / ms);
          const ease = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
          el.scrollTop = startTop + delta * ease;
          p < 1 ? requestAnimationFrame(tick) : done();
        };
        requestAnimationFrame(tick);
      });
    },
    { selector, fraction, ms },
  );
}

/** Briefly outline an element so the viewer's eye lands on it. */
export async function spotlight(page: Page, target: Locator, ms = 1400) {
  ms = paced(ms);
  await target
    .first()
    .evaluate((el, ms) => {
      const h = el as HTMLElement;
      const prev = h.style.outline;
      const prevOffset = h.style.outlineOffset;
      h.style.outline = "3px solid #ff7a1a";
      h.style.outlineOffset = "3px";
      setTimeout(() => {
        h.style.outline = prev;
        h.style.outlineOffset = prevOffset;
      }, ms);
    }, ms)
    .catch(() => {});
  await page.waitForTimeout(ms);
}

// ---------------------------------------------------------------------------
// step(): soft-fail wrapper. On a first run against a real app most selectors
// are guesses. In soft mode (default) a failed step is logged to
// demo-output/scene-report.json and the run continues, so one recording shows
// you every scene that needs fixing. DEMO_STRICT=1 makes it fail loudly.
// ---------------------------------------------------------------------------
type Miss = { scene: string; step: string; error: string };
let misses: Miss[] = [];
let currentScene = "";

export function resetReport() {
  misses = [];
}
export function inScene(id: string) {
  currentScene = id;
}
export async function step(label: string, fn: () => Promise<unknown>, timeout = 12_000) {
  const strict = process.env.DEMO_STRICT === "1";
  const t0 = Date.now();
  try {
    await Promise.race([
      fn(),
      new Promise((_, reject) => setTimeout(() => reject(new Error(`timed out after ${timeout}ms`)), timeout)),
    ]);
  } catch (err) {
    const error = String((err as Error)?.message ?? err).split("\n")[0];
    if (strict) throw new Error(`[${currentScene}] ${label}: ${error}`);
    console.warn(`  ⚠ [${currentScene}] ${label}: ${error}`);
    misses.push({ scene: currentScene, step: label, error });
  }
  if (process.env.DEMO_DEBUG) console.log(`    ${label}: ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}
export function flushReport() {
  fs.mkdirSync(OUT_DIR, { recursive: true });
  fs.writeFileSync(`${OUT_DIR}/scene-report.json`, JSON.stringify({ misses }, null, 2));
  if (misses.length) {
    console.warn(`\n${misses.length} step(s) did not run — see ${OUT_DIR}/scene-report.json`);
  } else {
    console.log("\nAll scene steps ran.");
  }
}
