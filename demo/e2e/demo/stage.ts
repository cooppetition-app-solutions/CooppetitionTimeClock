// Helpers for the stage page (stage/index.html) and the TimeClock app inside its device frames.
//
// The app is the real TimeClock web app (local copy, demo data), loaded in an iframe sized like a
// phone, a tablet or a laptop and scaled into the frame. Scenes find things by role and accessible
// name inside that iframe. A tap is shown on the stage (fingertip, or a mouse arrow on the laptop,
// plus a ripple) and sent as a real mouse click at the same spot.
import crypto from "node:crypto";
import type { FrameLocator, Locator, Page } from "@playwright/test";
import { DEMO_CONFIG } from "../../demo.config";
import { paced } from "./helpers";

export type Device = "phone" | "tablet" | "laptop";
let current: Device = "phone";

const APP = DEMO_CONFIG.appUrl;
export const appFrame = (page: Page, device: Device = current): FrameLocator => page.frameLocator(`#app-${device}`);

/** The demo access gate's cookie for the local credentials (see local-app/timeclock-local.sh). */
function gateCookie() {
  const { email, password } = DEMO_CONFIG.gate;
  return crypto.createHmac("sha256", password).update(`timeclock-gate:${email.toLowerCase()}`).digest("hex");
}

/**
 * Warm-up before the clock starts: match the browser's clock to the app's (the app may run at a
 * set time of day, see timeclock-local.sh), let it past the access gate, and load the stage.
 */
export async function openStage(page: Page) {
  const res = await fetch(`${APP}/access`).catch(() => null);
  const serverNow = res?.headers.get("date");
  if (serverNow) await page.context().clock.install({ time: new Date(serverNow) });
  await page.context().addCookies([{ name: "tc_gate", value: gateCookie(), url: APP }]);
  await page.goto(`/stage/index.html?app=${encodeURIComponent(APP)}`);
  await page.evaluate(() => document.fonts.ready);
}

/** Sign in as a demo person (by id) — off camera, like a phone that is already signed in. */
export async function signIn(page: Page, userId: string) {
  await page.context().addCookies([{ name: "tc_uid", value: userId, url: APP }]);
}

/** Lock the kiosk to a job site, as a foreman would once per tablet. */
export async function kioskFor(page: Page, jobId: string) {
  await page.context().addCookies([{ name: "tc_kiosk", value: jobId, url: APP }]);
}

/** Move where the recording browser says it is (the app's geofence check reads it). */
export async function standAt(page: Page, latitude: number, longitude: number) {
  await page.context().setGeolocation({ latitude, longitude, accuracy: 12 });
}

/** Show a device on the stage and open a page of the app in it. */
export async function open(page: Page, device: Device, path: string) {
  current = device;
  await page.evaluate(([d, p]) => (window as any).stage.open(d, p), [device, path] as const);
  await appFrame(page).locator("main, body").first().waitFor({ timeout: 20_000 });
  await page.waitForTimeout(400);
}

/** Switch the stage to a device without reloading it. */
export async function showDevice(page: Page, device: Device) {
  current = device;
  await page.evaluate((d) => (window as any).stage.device(d), device);
}

export const role = (page: Page, r: Parameters<FrameLocator["getByRole"]>[0], name?: string | RegExp, exact = false) =>
  appFrame(page).getByRole(r, name === undefined ? undefined : { name, exact });
export const btn = (page: Page, name: string | RegExp, exact = false) => role(page, "button", name, exact);
export const link = (page: Page, name: string | RegExp, exact = false) => role(page, "link", name, exact);
export const text = (page: Page, t: string | RegExp) => appFrame(page).getByText(t).first();
export const css = (page: Page, selector: string) => appFrame(page).locator(selector).first();

/** Glide an element to the middle of the screen (the app scrolls itself, smoothly). */
export async function reveal(page: Page, target: Locator) {
  const el = target.first();
  await el.waitFor({ state: "visible", timeout: 15_000 });
  const inView = await el.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return r.top >= 60 && r.bottom <= window.innerHeight - 80;
  });
  if (inView) return;
  await el.evaluate((e) => e.scrollIntoView({ behavior: "smooth", block: "center", inline: "nearest" }));
  await page.waitForTimeout(750);
}

/** Scroll the app's page by dy CSS pixels (negative = up), smoothly. */
export async function scrollBy(page: Page, dy: number) {
  await appFrame(page).locator("body").evaluate((_, dy) => window.scrollBy({ top: dy, behavior: "smooth" }), dy);
  await page.waitForTimeout(800);
}
export async function scrollTop(page: Page) {
  await appFrame(page).locator("body").evaluate(() => window.scrollTo({ top: 0, behavior: "smooth" }));
  await page.waitForTimeout(700);
}

/** Tap/click an element: the pointer glides there, a ripple shows, then the real click. */
export async function tap(page: Page, target: Locator, opts: { pauseAfter?: number; scroll?: boolean } = {}) {
  const el = target.first();
  await el.waitFor({ state: "visible", timeout: 15_000 });
  if (opts.scroll !== false) await reveal(page, el);
  const b = (await el.boundingBox())!;
  const x = b.x + b.width / 2, y = b.y + b.height / 2;
  await page.evaluate(([x, y]) => (window as any).stage.tap(x, y), [x, y]);
  await page.waitForTimeout(560);
  await page.mouse.click(x, y);
  await page.waitForTimeout(opts.pauseAfter ?? 800);
}

/** Outline an element so the viewer's eye lands on it. Scrolls it into view first. */
export async function ring(page: Page, target: Locator, ms = 1800, opts: { scroll?: boolean; pad?: number } = {}) {
  const el = target.first();
  if (opts.scroll !== false) await reveal(page, el);
  const b = await el.boundingBox();
  ms = paced(ms);
  const p = opts.pad ?? 0;
  if (b) await page.evaluate(([x, y, w, h, ms]) => (window as any).stage.ring(x, y, w, h, ms), [b.x - p, b.y - p, b.width + 2 * p, b.height + 2 * p, ms]);
  await page.waitForTimeout(ms);
}

/** Type into a field like a person: click it, clear it, then type. */
export async function typeInto(page: Page, target: Locator, value: string, delay = 55) {
  await tap(page, target, { pauseAfter: 250 });
  await target.first().fill("");
  await target.first().pressSequentially(value, { delay });
  await page.waitForTimeout(300);
}

/** Set a date or time picker (typing into one garbles it): a tap, then the value. */
export async function setPicker(page: Page, target: Locator, value: string) {
  await tap(page, target, { pauseAfter: 300 });
  await page.keyboard.press("Escape");
  await target.first().fill(value);
  await page.waitForTimeout(500);
}

/** Pick an option in a <select> (shown as a tap, then the choice). */
export async function choose(page: Page, target: Locator, label: string) {
  await tap(page, target, { pauseAfter: 300 });
  await target.first().selectOption({ label });
  await page.waitForTimeout(500);
}

/** Wait for text to appear in the app (e.g. a confirmation). */
export async function seen(page: Page, t: string | RegExp, timeout = 15_000) {
  await appFrame(page).getByText(t).first().waitFor({ timeout });
}

export type Caption = { eyebrow: string; title: string; body?: string; chips?: string[] };
export async function caption(page: Page, c: Caption) {
  await page.evaluate((c) => (window as any).stage.caption(c), c);
}

export async function progress(page: Page, stops: string[], i: number) {
  await page.evaluate(([s, i]) => (window as any).stage.progress(s, i), [stops, i] as const);
}

export async function showSlide(page: Page, html: string) {
  await page.evaluate((h) => (window as any).stage.slide(h), html);
  await page.evaluate(() => document.fonts.ready);
}

export async function hideSlide(page: Page) {
  await page.evaluate(() => (window as any).stage.unslide());
  await page.waitForTimeout(900);
}
