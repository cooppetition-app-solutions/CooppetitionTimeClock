// The recording harness: runs every scene in order inside ONE page (one
// video), stamps where each scene starts and ends, and saves the raw webm.
//
//   DEMO_SCENES=01-dashboard,05-proof   record only these ids (keeps order)
//   DEMO_STRICT=1                       fail on the first missing selector
import { test } from "@playwright/test";
import fs from "node:fs";
import { VIDEO, sceneIds } from "../demo/videos";
import { OUT_DIR } from "../demo/video";
import { flushReport, resetReport, setPace } from "../demo/helpers";
import { DEMO_CONFIG } from "../../demo.config";

/**
 * Voice pacing (DEMO_PACE=0 turns it off). When voice files exist, each scene is made to last
 * as long as its narration: a per-scene factor in demo-output/pace.json stretches the scene's
 * pauses and spotlights, and any remaining shortfall is filled with live picture at the end of
 * the scene, so the assembler never has to freeze a frame. Each run refines the factors — run
 * `voice` before `record`, and record twice after a big narration change.
 */
const PACE_FILE = `${OUT_DIR}/pace.json`;
function voiceTargets(): Record<string, number> {
  const file = `${OUT_DIR}/voice/manifest.json`;
  if (process.env.DEMO_PACE === "0" || !fs.existsSync(file)) return {};
  const manifest = JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, { duration: number }>;
  const out: Record<string, number> = {};
  for (const [id, v] of Object.entries(manifest)) {
    const delay = (VIDEO.voiceDelayMs[id] ?? DEMO_CONFIG.defaultVoiceDelayMs) / 1000;
    out[id] = delay + v.duration + DEMO_CONFIG.voiceTailSec;
  }
  return out;
}
import * as ui from "../demo/ui";

/**
 * On-screen text swaps (optional `ON_SCREEN_TEXT` export in ui.ts): replaces text in what the
 * recording browser DISPLAYS — text nodes, placeholders, titles — without changing the app.
 * For copy that can't be changed in the app itself (e.g. a hard-coded third-party name).
 * Runs before any page script and keeps applying as the app re-renders.
 */
/**
 * On-screen hiding (optional `ON_SCREEN_HIDE` export in ui.ts): hides, in the recording only,
 * the smallest element whose text starts with each given string — a button for something not
 * offered yet, a developer note. The app is unchanged.
 */
function hideScript(prefixes: string[]) {
  const starts = (el: Element) => {
    const t = (el.textContent ?? "").trim();
    return prefixes.some((pre) => t.startsWith(pre));
  };
  const fix = () => {
    for (const el of Array.from(document.body.querySelectorAll("button, a, p, span, div, label"))) {
      if ((el as HTMLElement).dataset.demoHidden || !starts(el)) continue;
      if (Array.from(el.children).some(starts)) continue; // hide the smallest match only
      (el as HTMLElement).style.setProperty("display", "none", "important");
      (el as HTMLElement).dataset.demoHidden = "1";
    }
  };
  const start = () => {
    fix();
    new MutationObserver(fix).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
}

function swapScript(pairs: [string, string][]) {
  const swap = (s: string) => pairs.reduce((acc, [from, to]) => acc.split(from).join(to), s);
  const fix = (root: Node) => {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const v = n.nodeValue ?? "";
      const w = swap(v);
      if (w !== v) n.nodeValue = w;
    }
    const scope = root instanceof Element ? [root, ...Array.from(root.querySelectorAll("*"))] : [];
    for (const el of scope) {
      for (const attr of ["placeholder", "title", "aria-label", "value"]) {
        const v = el.getAttribute(attr);
        if (v && swap(v) !== v) el.setAttribute(attr, swap(v));
      }
    }
  };
  const start = () => {
    fix(document.body);
    new MutationObserver((records) => {
      for (const r of records) {
        if (r.type === "characterData") fix(r.target);
        r.addedNodes.forEach((n) => fix(n));
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  };
  if (document.body) start();
  else document.addEventListener("DOMContentLoaded", start);
}

test("record demo", async ({ page }) => {
  // The video's t=0 is when the page was created, just before this line.
  const pageCreatedAt = Date.now();
  fs.mkdirSync(OUT_DIR, { recursive: true });
  const only = process.env.DEMO_SCENES?.split(",").map((s) => s.trim()).filter(Boolean);
  const ids = only?.length ? sceneIds.filter((id) => only.includes(id)) : sceneIds;
  resetReport();
  const swaps = Object.entries((ui as { ON_SCREEN_TEXT?: Record<string, string> }).ON_SCREEN_TEXT ?? {});
  if (swaps.length) await page.addInitScript(swapScript, swaps);
  const hides = (ui as { ON_SCREEN_HIDE?: string[] }).ON_SCREEN_HIDE ?? [];
  if (hides.length) await page.addInitScript(hideScript, hides);

  // Land on the start page before the clock starts, so the first scene
  // does not open on a blank tab. A video can bring its own warm-up (here: the stage page with
  // the app loaded behind the opening slide, see videos.ts).
  if (VIDEO.prepare) await VIDEO.prepare(page);
  else {
    await page.goto("/");
    await page.waitForLoadState("networkidle").catch(() => {});
  }

  const videoStart = Date.now();
  const timestamps: { id: string; start: number; end: number }[] = [];
  const targets = voiceTargets();
  const pace: Record<string, number> = fs.existsSync(PACE_FILE) ? JSON.parse(fs.readFileSync(PACE_FILE, "utf8")) : {};
  for (const id of ids) {
    const start = (Date.now() - videoStart) / 1000;
    const factor = pace[id] ?? 1;
    setPace(targets[id] ? factor : 1);
    console.log(`▶ ${id}${targets[id] ? `  (voice ${targets[id].toFixed(1)}s, pace ×${factor.toFixed(2)})` : ""}`);
    await VIDEO.scenes[id](page);
    const natural = (Date.now() - videoStart) / 1000 - start;
    const target = targets[id];
    if (target) {
      // Learn for next time: stretch (or relax) the deliberate waits toward the voice length.
      if (natural < target * 0.97 || natural > target * 1.25) {
        pace[id] = Math.min(10, Math.max(0.5, +(factor * (target / natural)).toFixed(3)));
      }
      // This time: hold live picture for whatever is still missing.
      if (natural < target) await page.waitForTimeout((target - natural) * 1000);
    }
    timestamps.push({ id, start, end: (Date.now() - videoStart) / 1000 });
  }
  setPace(1);
  if (Object.keys(targets).length) fs.writeFileSync(PACE_FILE, JSON.stringify(pace, null, 2));

  // Shift scene times by the warm-up (initial page load) so they line up
  // with the video's own clock.
  const offset = (videoStart - pageCreatedAt) / 1000;
  const aligned = timestamps.map((t) => ({
    id: t.id,
    start: +(t.start + offset).toFixed(3),
    end: +(t.end + offset).toFixed(3),
  }));
  fs.writeFileSync(`${OUT_DIR}/scene-timestamps.json`, JSON.stringify(aligned, null, 2));
  flushReport();

  // Playwright writes the video when the page closes — never kill the run early.
  const video = page.video();
  await page.close();
  if (video) await video.saveAs(`${OUT_DIR}/raw.webm`);
});
