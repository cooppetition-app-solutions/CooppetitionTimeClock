// The office video (owners, admins, payroll), scene by scene, on the laptop. Ids are the join key
// for narration, speed, moods, sound cues and voice files — keep them stable. Each scene leaves
// the app where the next one begins. Recorded with the app's clock at Friday 9:52 a.m. Toronto
// (see index.ts), so crews have been on site since 7:00 and the pay period is two weeks in.
import type { Page } from "@playwright/test";
import type { SceneFn } from "../types";
import { pause, step } from "../helpers";
import { appScene, slideScene } from "../appscene";
import { officeClose, officeIntro } from "../slides";
import { btn, choose, css, open, ring, role, scrollBy, scrollTop, seen, setPicker, signIn, tap, text, typeInto } from "../stage";

const sec = (page: Parameters<SceneFn>[0], title: string) => css(page, `main section:has(h2:text-is("${title}"))`);
export const STOPS = ["CLOCK IN", "On site", "Schedule", "Jobs", "People", "Timesheets", "Payroll", "Messages", "Brand", "Integrations", "CLOCK OUT"];
const nav = (page: Page, href: string) => tap(page, css(page, `aside a[href="${href}"]`), { pauseAfter: 1200 });
const heading = (page: Page, name: string) => role(page, "heading", name);

export const SCENES: Record<string, SceneFn> = {
  "of-00-intro": slideScene("of-00-intro", officeIntro, STOPS, 0),

  "of-01-dashboard": appScene("of-01-dashboard", STOPS, 1,
    { eyebrow: "TimeClock for the office · On site now", title: "Who's on site, <em>right now.</em>", body: "Live headcount by job, updated every 30 seconds.", chips: ["On the clock", "By job", "Flags"] },
    async (page) => {
      await pause(page, 600);
      await step("on the clock", () => ring(page, css(page, "main .card"), 2200));
      await step("stats row", () => ring(page, css(page, "main .grid"), 2200));
      await step("by job", () => ring(page, css(page, "main section:nth-of-type(1) .grid"), 2600));
      await step("everyone", () => ring(page, css(page, "main section:nth-of-type(2) table"), 2800));
      await step("on site badge", () => ring(page, text(page, /On site since/), 1800));
      await pause(page);
    }, { fromSlide: true, setup: async (page) => { await signIn(page, "u-dana"); await open(page, "laptop", "/admin"); } }),

  "of-02-schedule": appScene("of-02-schedule", STOPS, 2,
    { eyebrow: "Office · Schedule", title: "Plan the week <em>in one grid.</em>", body: "Add a shift and the worker gets a notification.", chips: ["Week view", "Overlap check", "Notify the worker"] },
    async (page) => {
      await step("open schedule", () => nav(page, "/admin/schedule"));
      await step("grid", () => ring(page, css(page, "main table"), 2400));
      await step("today", () => ring(page, css(page, "main thead th.bg-brand\\/5"), 1400));
      await step("to the form", () => scrollBy(page, 520));
      await step("worker", () => choose(page, css(page, 'select[name="userId"]'), "Ben Kowalski"));
      await step("job", () => choose(page, css(page, 'select[name="jobId"]'), "King St Condo — Phase 2"));
      await step("date", () => setPicker(page, css(page, 'input[name="date"]'), "2026-12-12"));
      await step("end", () => setPicker(page, css(page, 'input[name="end"]'), "12:00"));
      await step("notes", () => typeInto(page, css(page, 'input[name="notes"]'), "Saturday pour. Bring cold-weather gear.", 35));
      await step("notify", () => ring(page, css(page, 'input[name="notify"]'), 1000, { pad: 6 }));
      await step("add shift", () => tap(page, btn(page, "Add shift"), { pauseAfter: 1200 }));
      await step("added", () => seen(page, "Shift added."));
      await step("confirm", () => ring(page, text(page, "Shift added."), 1600));
      await step("back up", () => scrollTop(page));
    }),

  "of-03-jobs": appScene("of-03-jobs", STOPS, 3,
    { eyebrow: "Office · Jobs & sites", title: "Every site has <em>a fence.</em>", body: "A GPS geofence, a printable QR code and its own offline rules.", chips: ["Geofence", "Flag or block", "QR code", "Kiosk"] },
    async (page) => {
      await step("open jobs", () => nav(page, "/admin/jobs"));
      await step("jobs table", () => ring(page, css(page, "main table"), 2200));
      await step("open etobicoke", () => tap(page, role(page, "link", "Etobicoke Warehouse Reno"), { pauseAfter: 1400 }));
      await step("radius", () => ring(page, css(page, 'input[name="geofenceRadiusM"]'), 1800, { pad: 4 }));
      await step("flag or block", () => ring(page, css(page, 'select[name="geofenceEnforcement"]'), 1800, { pad: 4 }));
      await step("require qr", () => ring(page, css(page, 'input[name="requireQr"]'), 1400, { pad: 8 }));
      await step("qr code", () => ring(page, heading(page, "Site QR code").locator("xpath=.."), 2600));
      await step("kiosk", () => ring(page, heading(page, "Site kiosk").locator("xpath=.."), 1800));
      await step("offline & location", () => ring(page, sec(page, "Offline & location").locator(".card"), 2400));
      await step("back up", () => scrollTop(page));
    }),

  "of-04-people": appScene("of-04-people", STOPS, 4,
    { eyebrow: "Office · People", title: "Four roles, <em>one team.</em>", body: "Employee, foreman, office and owner, each with the right tools.", chips: ["Roles", "Pay rates", "Kiosk PINs", "Location consent"] },
    async (page) => {
      await step("open people", () => nav(page, "/admin/people"));
      await step("team", () => ring(page, css(page, "main table"), 2200));
      await step("roles", () => ring(page, css(page, "main table tbody tr:nth-child(3) td:nth-child(2)"), 1800, { pad: 4 }));
      await step("consent", () => ring(page, css(page, "main table thead th:nth-child(6)"), 1600, { pad: 4 }));
      await step("add person", () => ring(page, sec(page, "Add a person").locator("form"), 2400));
      await step("back up", () => scrollTop(page));
    }),

  "of-05-timesheets": appScene("of-05-timesheets", STOPS, 5,
    { eyebrow: "Office · Timesheets", title: "Approve hours <em>you can trust.</em>", body: "Overtime and missed breaks worked out for you.", chips: ["Regular", "Overtime", "Break rules", "Audit trail"] },
    async (page) => {
      await step("open timesheets", () => nav(page, "/admin/timesheets"));
      await step("needs a look", () => ring(page, text(page, "needs a look"), 1800, { pad: 4 }));
      await step("open ravi", () => tap(page, css(page, "summary:has-text('Ravi Patel')"), { pauseAfter: 1000 }));
      await step("break missed", () => ring(page, text(page, "break missed"), 2200, { pad: 4 }));
      await step("hours", () => ring(page, css(page, "details[open] table"), 2200));
      await step("approve", () => tap(page, css(page, "details[open] button:has-text('Approve for payroll')"), { pauseAfter: 1200 }));
      await step("ravi done", () => ring(page, css(page, "summary:has-text('Ravi Patel')"), 1800, { pad: 4 }));
      await step("close ravi", () => tap(page, css(page, "summary:has-text('Ravi Patel')"), { pauseAfter: 500 }));
      await step("back up", () => scrollTop(page));
    }),

  "of-06-payroll": appScene("of-06-payroll", STOPS, 6,
    { eyebrow: "Office · Payroll export", title: "Payroll in <em>one click.</em>", body: "Approved hours by employee, day, job and cost code.", chips: ["CSV for any payroll", "QuickBooks", "Wagepoint", "Dayforce", "ADP"] },
    async (page) => {
      await step("open payroll", () => nav(page, "/admin/payroll"));
      await step("previous period", () => tap(page, css(page, "main a:has-text('←')"), { pauseAfter: 1400 }));
      await step("totals", () => ring(page, css(page, "main .grid"), 2200));
      await step("providers", () => ring(page, sec(page, "Send to").locator(".grid"), 2600));
      await step("download csv", () => tap(page, btn(page, "Download CSV"), { pauseAfter: 1400 }));
      await step("rows", () => ring(page, sec(page, "Rows in this export").locator("table"), 2400));
      await step("back up", () => scrollTop(page));
    }),

  "of-07-messages": appScene("of-07-messages", STOPS, 7,
    { eyebrow: "Office · Messages", title: "One message, <em>whole crew.</em>", body: "Send to everyone, a job's crew or one person.", chips: ["In-app", "Text", "Email", "Push"] },
    async (page) => {
      await step("open messages", () => nav(page, "/admin/messages"));
      await step("audience", () => choose(page, css(page, 'select[name="audience"]'), "King St Condo — Phase 2"));
      await step("subject", () => typeInto(page, css(page, 'input[name="subject"]'), "Weather update", 40));
      await step("body", () => typeInto(page, css(page, 'textarea[name="body"]'), "Freezing rain this afternoon. Pour moved to Saturday, same start time.", 22));
      await step("channels", () => ring(page, css(page, "fieldset"), 2000, { pad: 6 }));
      await step("send", () => tap(page, btn(page, "Send", true), { pauseAfter: 1200 }));
      await step("sent", () => seen(page, /Sent to/));
      await step("read receipts", () => ring(page, text(page, /read \d+\//), 2000, { pad: 4 }));
    }),

  "of-08-brand": appScene("of-08-brand", STOPS, 8,
    { eyebrow: "Office · Company & branding", title: "Your name. <em>Your colours.</em>", body: "White-label, with overtime rules for every province.", chips: ["Logo & colours", "Pay periods", "13 provinces & territories", "US rules"] },
    async (page) => {
      await step("open settings", () => nav(page, "/admin/settings"));
      await step("branding", () => ring(page, sec(page, "Branding").locator(".card"), 2400));
      await step("rules", () => ring(page, css(page, 'select[name="labourRuleSet"]'), 1800, { pad: 4 }));
      await step("rule table", () => ring(page, sec(page, "Rule set reference").locator("table"), 2800));
      await step("back up", () => scrollTop(page));
    }),

  "of-09-integrations": appScene("of-09-integrations", STOPS, 9,
    { eyebrow: "Office · Integrations", title: "Ready to <em>connect.</em>", body: "Payroll and messaging connections, laid out and ready to hook up.", chips: ["QuickBooks Online", "Wagepoint", "Dayforce", "ADP", "SMS · Email · Push"] },
    async (page) => {
      await step("open integrations", () => nav(page, "/admin/integrations"));
      await step("payroll", () => ring(page, sec(page, "Payroll").locator(".grid"), 2600));
      await step("to messaging", () => scrollBy(page, 560));
      await step("messaging", () => ring(page, sec(page, "Messaging").locator(".grid"), 2400));
      await step("back up", () => scrollTop(page));
      await pause(page);
    }),

  "of-10-close": slideScene("of-10-close", officeClose, STOPS, 10),
};
