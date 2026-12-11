// The crew video (employees, foremen, the site kiosk), scene by scene. Ids are the join key for
// narration, speed, moods, sound cues and voice files — keep them stable. Recorded with the app's
// clock at Friday 6:50 a.m. Toronto (see index.ts), just before the 7:00 shifts, so the crew is
// still to clock in. The browser stands at each worker's job site (standAt), so the geofence check
// sees them on site; each person is signed in off camera, like a phone that already is.
import type { Page } from "@playwright/test";
import type { SceneFn } from "../types";
import { pause, step } from "../helpers";
import { appScene, slideScene } from "../appscene";
import { crewClose, crewIntro } from "../slides";
import { btn, choose, css, kioskFor, link, open, ring, role, scrollBy, scrollTop, seen, signIn, standAt, tap, text, typeInto } from "../stage";

export const STOPS = ["CLOCK IN", "Clock in", "Schedule", "Hours", "Messages", "QR", "No signal", "Crew", "Approve", "Sites", "Kiosk", "CLOCK OUT"];
const SITE = {
  king: [43.6455, -79.395] as const,
  etobicoke: [43.6905, -79.5832] as const,
};
const tab = (page: Page, name: string) => tap(page, css(page, `nav a:visible:has-text("${name}")`), { pauseAfter: 1200, scroll: false });

export const SCENES: Record<string, SceneFn> = {
  "cr-00-intro": slideScene("cr-00-intro", crewIntro, STOPS, 0),

  "cr-01-clock-in": appScene("cr-01-clock-in", STOPS, 1,
    { eyebrow: "TimeClock for crews · Clock in", title: "On the clock <em>in one tap.</em>", body: "GPS checks you're on site, on any phone.", chips: ["Today's job", "Task code", "GPS geofence"] },
    async (page) => {
      await pause(page, 600);
      await step("job", () => ring(page, css(page, "#job"), 1800, { pad: 4 }));
      await step("task", () => ring(page, css(page, "#cc"), 1600, { pad: 4 }));
      await step("consent", () => tap(page, css(page, 'main input[type="checkbox"]'), { pauseAfter: 700 }));
      await step("clock in", () => tap(page, btn(page, "Clock in", true), { pauseAfter: 600 }));
      await step("on the clock", () => seen(page, "On the clock"));
      await step("confirmed", () => ring(page, text(page, "Clocked in."), 1600, { pad: 4 }));
      await step("timer", () => ring(page, css(page, "main .text-4xl"), 1800, { pad: 8 }));
      await step("today's shift", () => ring(page, css(page, "main li.card"), 1800, { pad: 4 }));
    }, { fromSlide: true, setup: async (page) => { await signIn(page, "u-tyler"); await standAt(page, ...SITE.king); await open(page, "phone", "/me"); } }),

  "cr-02-schedule": appScene("cr-02-schedule", STOPS, 2,
    { eyebrow: "Crews · Schedule", title: "Know where <em>you're working.</em>", body: "Two weeks ahead, with the address and notes from the office.", chips: ["Next two weeks", "Notes", "Directions"] },
    async (page) => {
      await step("schedule tab", () => tab(page, "Schedule"));
      await step("today", () => ring(page, css(page, "main .card"), 2000));
      await step("directions", () => ring(page, link(page, "Directions →"), 1600, { pad: 6 }));
      await step("scroll", () => scrollBy(page, 420));
      await step("next week", () => ring(page, css(page, "main .card >> nth=5"), 1600));
      await step("back up", () => scrollTop(page));
    }),

  "cr-03-hours": appScene("cr-03-hours", STOPS, 3,
    { eyebrow: "Crews · Hours", title: "Every hour, <em>counted right.</em>", body: "Regular, overtime and breaks, worked out by the rules.", chips: ["Day by day", "Overtime", "Submit"] },
    async (page) => {
      await step("hours tab", () => tab(page, "Hours"));
      await step("table", () => ring(page, css(page, "main table"), 2400));
      await step("totals", () => ring(page, css(page, "main table tr.bg-stone-50"), 1800));
      await step("submit", () => tap(page, btn(page, "Submit timesheet"), { pauseAfter: 1000 }));
      await step("status", () => ring(page, text(page, /^Submitted$/), 1800, { pad: 6 }));
      await step("back up", () => scrollTop(page));
    }),

  "cr-04-messages": appScene("cr-04-messages", STOPS, 4,
    { eyebrow: "Crews · Messages", title: "News from <em>the office.</em>", body: "Schedule changes and site updates, in the app.", chips: ["Company", "Your job's crew", "Just you"] },
    async (page) => {
      await step("messages tab", () => tab(page, "Messages"));
      await step("latest", () => ring(page, css(page, "main li"), 2200));
      await step("mark read", () => tap(page, css(page, "main li button:has-text('Mark as read')"), { pauseAfter: 900 }));
      await step("next", () => ring(page, css(page, "main li >> nth=1"), 1800));
    }),

  "cr-05-qr": appScene("cr-05-qr", STOPS, 5,
    { eyebrow: "Crews · QR check-in", title: "Scan the <em>site code.</em>", body: "Sites can ask for a QR scan at the gate, as well as GPS.", chips: ["QR at the gate", "GPS", "Checked on the spot"] },
    async (page) => {
      await step("needs qr", () => ring(page, text(page, /needs a QR scan/), 2400, { pad: 6 }));
      await step("scan the code", () => open(page, "phone", "/punch/qr/qr-job-etob"));
      await step("verified", () => ring(page, text(page, /QR verified/), 1800, { pad: 6 }));
      await step("consent", () => tap(page, css(page, 'main input[type="checkbox"]'), { pauseAfter: 600 }));
      await step("clock in", () => tap(page, btn(page, "Clock in", true), { pauseAfter: 600 }));
      await step("on the clock", () => seen(page, "On the clock"));
      await step("confirmed", () => ring(page, text(page, "Clocked in."), 1800, { pad: 4 }));
      await step("to my app", () => tap(page, link(page, "Go to my app →"), { pauseAfter: 1200 }));
      await step("qr badge", () => ring(page, css(page, "main li:has-text('QR')"), 1800, { pad: 4 }));
    }, { setup: async (page) => { await signIn(page, "u-ravi"); await standAt(page, ...SITE.etobicoke); await open(page, "phone", "/me"); } }),

  "cr-06-offline": appScene("cr-06-offline", STOPS, 6,
    { eyebrow: "Crews · No signal", title: "No signal? <em>No problem.</em>", body: "Punches are saved on the phone and sent when signal returns.", chips: ["Saved on the phone", "Real time & place", "Sent automatically"] },
    async (page) => {
      await step("go offline", async () => { await page.context().setOffline(true); await page.waitForTimeout(800); });
      await step("offline banner", () => ring(page, text(page, /You're offline/), 2000, { pad: 4, scroll: false }));
      await step("start break", () => tap(page, btn(page, "Start break", true), { pauseAfter: 900 }));
      await step("saved", () => ring(page, text(page, /Saved on this phone/), 2200, { pad: 4 }));
      await step("waiting", () => ring(page, text(page, /waiting to sync/), 1600, { pad: 4, scroll: false }));
      await step("back online", async () => { await page.context().setOffline(false); await page.waitForTimeout(3500); });
      await step("synced", () => ring(page, css(page, "main li:has-text('offline')"), 2000, { pad: 4 }));
      await step("end break", () => tap(page, btn(page, "End break", true), { pauseAfter: 900 }));
    }),

  "cr-07-crew": appScene("cr-07-crew", STOPS, 7,
    { eyebrow: "Foremen · Crew today", title: "Your crew, <em>at a glance.</em>", body: "Who's on, who's on break, who's missing, on your jobs.", chips: ["Live status", "Flags", "Punch for crew"] },
    async (page) => {
      await step("board", () => ring(page, css(page, "main table"), 2400));
      await step("tyler on site", () => ring(page, css(page, "main tr:has-text('Tyler Chen') td:nth-child(2) span"), 1800, { pad: 4 }));
      await step("to the form", () => scrollBy(page, 380));
      await step("who", () => choose(page, css(page, 'select[name="userId"]'), "Aisha Mohamed"));
      await step("note", () => typeInto(page, css(page, 'input[name="note"]'), "Phone died at the gate", 35));
      await step("record", () => tap(page, btn(page, "Record punch"), { pauseAfter: 1200 }));
      await step("recorded", () => seen(page, /Punch recorded/));
      await step("confirm", () => ring(page, text(page, /Punch recorded/), 1800, { pad: 4 }));
      await step("back up", () => scrollTop(page));
      await step("aisha on site", () => ring(page, css(page, "main tr:has-text('Aisha Mohamed') td:nth-child(2) span"), 1800, { pad: 4 }));
    }, { setup: async (page) => { await signIn(page, "u-marco"); await standAt(page, ...SITE.king); await open(page, "phone", "/crew"); } }),

  "cr-08-approve": appScene("cr-08-approve", STOPS, 8,
    { eyebrow: "Foremen · Crew timesheets", title: "Approve <em>from the site.</em>", body: "Foremen sign off first; the office gives final approval.", chips: ["Hours by day", "Send back", "Approve"] },
    async (page) => {
      await step("list", () => ring(page, css(page, "main details"), 1800));
      await step("open tyler", () => tap(page, css(page, "summary:has-text('Tyler Chen')"), { pauseAfter: 900 }));
      await step("submitted", () => ring(page, css(page, "details[open] summary"), 1600));
      await step("hours", () => ring(page, css(page, "details[open] table"), 2200));
      await step("approve", () => tap(page, css(page, "details[open] button:has-text('Approve (foreman)')"), { pauseAfter: 1100 }));
      await step("tyler done", () => ring(page, css(page, "summary:has-text('Tyler Chen')"), 2000, { pad: 4 }));
    }, { setup: (page) => open(page, "phone", "/crew/timesheets") }),

  "cr-09-sites": appScene("cr-09-sites", STOPS, 9,
    { eyebrow: "Foremen · Site settings", title: "Set the rules <em>for your site.</em>", body: "No-signal mode and location tracking, chosen site by site.", chips: ["Save & sync later", "Location tracking", "QR code", "Kiosk"] },
    async (page) => {
      await step("king st", () => ring(page, role(page, "heading", "King St Condo — Phase 2"), 1600, { pad: 6 }));
      await step("offline options", () => ring(page, css(page, "fieldset"), 2200, { pad: 6 }));
      await step("save & sync", () => tap(page, css(page, 'input[name="offlineMode"][value="queue"]'), { pauseAfter: 600 }));
      await step("gps mode", () => ring(page, css(page, 'select[name="gpsMode"]'), 1600, { pad: 4 }));
      await step("save", () => tap(page, btn(page, "Save site settings"), { pauseAfter: 1100 }));
      await step("saved", () => ring(page, text(page, /Saved for King St/), 1400, { pad: 4 }));
      await step("qr", () => ring(page, css(page, "figure"), 1800, { pad: 6 }));
      await step("kiosk button", () => ring(page, btn(page, "Use this device as kiosk"), 1600, { pad: 4 }));
    }, { setup: (page) => open(page, "phone", "/crew/sites") }),

  "cr-10-kiosk": appScene("cr-10-kiosk", STOPS, 10,
    { eyebrow: "Crews · Site kiosk", title: "No phone? <em>Use the kiosk.</em>", body: "A shared tablet at the site, locked to that job, with a PIN for each worker.", chips: ["PIN pad", "Locked to the site", "Works with no signal"] },
    async (page) => {
      await step("pin pad", () => ring(page, css(page, "main .grid"), 1800, { pad: 8 }));
      for (const d of "3004") await step(`digit ${d}`, () => tap(page, btn(page, d, true), { pauseAfter: 250, scroll: false }));
      await step("go", () => tap(page, btn(page, "Go", true), { pauseAfter: 900, scroll: false }));
      await step("hello", () => seen(page, "Hi Jordan"));
      await step("hi jordan", () => ring(page, text(page, "Hi Jordan"), 1600, { pad: 8 }));
      await step("clock in", () => tap(page, btn(page, "Clock in", true), { pauseAfter: 600, scroll: false }));
      await step("done", () => ring(page, css(page, "div.rounded-2xl"), 2400, { pad: 6, scroll: false }));
    }, { setup: async (page) => { await kioskFor(page, "job-etob"); await standAt(page, ...SITE.etobicoke); await open(page, "tablet", "/kiosk"); } }),

  "cr-11-close": slideScene("cr-11-close", crewClose, STOPS, 11),
};
