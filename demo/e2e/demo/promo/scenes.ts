// The promo (~70 s): the whole product in one pass, crew first, then the office. Recorded with the
// app's clock at Friday 9:52 a.m. Toronto (6:52 a.m. in Vancouver), so the Northline crews are on
// site and Ridgeview's Vancouver crew is about to clock in. Scenes are shared with the teaser.
import type { SceneFn } from "../types";
import { pause, step } from "../helpers";
import { appScene, slideScene } from "../appscene";
import { promoClose, promoIntro } from "../slides";
import { btn, css, kioskFor, open, ring, role, seen, signIn, standAt, tap, text } from "../stage";
const heading = (page: Parameters<SceneFn>[0], name: string) => role(page, "heading", name);

const sec = (page: Parameters<SceneFn>[0], title: string) => css(page, `main section:has(h2:text-is("${title}"))`);
export const STOPS = ["CLOCK IN", "Phone", "Kiosk", "On site", "Timesheets", "Payroll", "Brand", "CLOCK OUT"];
const KITS = [49.2681, -123.1587] as const;

/** Scene bodies, shared with the teaser (which has its own ids, stops and captions). */
export const BODY = {
  clockIn: async (page: Parameters<SceneFn>[0]) => {
    await pause(page, 500);
    await step("job", () => ring(page, css(page, "#job"), 1300, { pad: 4 }));
    await step("consent", () => tap(page, css(page, 'main input[type="checkbox"]'), { pauseAfter: 500 }));
    await step("clock in", () => tap(page, btn(page, "Clock in", true), { pauseAfter: 600 }));
    await step("on the clock", () => seen(page, "On the clock"));
    await step("confirmed", () => ring(page, text(page, "Clocked in."), 1500, { pad: 4 }));
  },
  dashboard: async (page: Parameters<SceneFn>[0]) => {
    await pause(page, 500);
    await step("stats row", () => ring(page, css(page, "main .grid"), 2000));
    await step("by job", () => ring(page, css(page, "main section:nth-of-type(1) .grid"), 2200));
    await step("on site badge", () => ring(page, text(page, /On site since/), 1600));
  },
  payroll: async (page: Parameters<SceneFn>[0]) => {
    await step("open payroll", () => tap(page, css(page, 'aside a[href="/admin/payroll"]'), { pauseAfter: 1100 }));
    await step("previous period", () => tap(page, css(page, "main a:has-text('←')"), { pauseAfter: 1200 }));
    await step("totals", () => ring(page, css(page, "main .grid"), 1800));
    await step("providers", () => ring(page, sec(page, "Send to").locator(".grid"), 2200));
    await step("download csv", () => tap(page, btn(page, "Download CSV"), { pauseAfter: 1200 }));
  },
};

export const SCENES: Record<string, SceneFn> = {
  "pr-00-intro": slideScene("pr-00-intro", promoIntro, STOPS, 0),

  "pr-01-phone": appScene("pr-01-phone", STOPS, 1,
    { eyebrow: "Clock in from the site", title: "One tap. <em>On the clock.</em>", body: "GPS confirms they're on site.", chips: ["Any phone", "GPS geofence", "QR at the gate"] },
    BODY.clockIn,
    { fromSlide: true, setup: async (page) => { await signIn(page, "u-mei"); await standAt(page, ...KITS); await open(page, "phone", "/me"); } }),

  "pr-02-kiosk": appScene("pr-02-kiosk", STOPS, 2,
    { eyebrow: "No phone? Use the kiosk", title: "A tablet <em>at the gate.</em>", body: "Locked to the site, with a PIN for each worker.", chips: ["PIN pad", "Works with no signal"] },
    async (page) => {
      for (const d of "3002") await step(`digit ${d}`, () => tap(page, btn(page, d, true), { pauseAfter: 200, scroll: false }));
      await step("go", () => tap(page, btn(page, "Go", true), { pauseAfter: 800, scroll: false }));
      await step("hello", () => seen(page, "Hi Oscar"));
      await step("clock in", () => tap(page, btn(page, "Clock in", true), { pauseAfter: 600, scroll: false }));
      await step("done", () => ring(page, css(page, "div.rounded-2xl"), 1800, { pad: 6, scroll: false }));
    }, { setup: async (page) => { await kioskFor(page, "job-kits"); await open(page, "tablet", "/kiosk"); } }),

  "pr-03-dashboard": appScene("pr-03-dashboard", STOPS, 3,
    { eyebrow: "For the office", title: "Who's on site, <em>right now.</em>", body: "Live headcount by job.", chips: ["On the clock", "By job", "Flags"] },
    BODY.dashboard,
    { setup: async (page) => { await signIn(page, "u-dana"); await open(page, "laptop", "/admin"); } }),

  "pr-04-timesheets": appScene("pr-04-timesheets", STOPS, 4,
    { eyebrow: "Timesheets", title: "Hours <em>you can trust.</em>", body: "Overtime and missed breaks, worked out for you.", chips: ["Overtime", "Break rules", "Approvals"] },
    async (page) => {
      await step("open timesheets", () => tap(page, css(page, 'aside a[href="/admin/timesheets"]'), { pauseAfter: 1100 }));
      await step("open ravi", () => tap(page, css(page, "summary:has-text('Ravi Patel')"), { pauseAfter: 900 }));
      await step("break missed", () => ring(page, text(page, "break missed"), 1800, { pad: 4 }));
      await step("approve", () => tap(page, css(page, "details[open] button:has-text('Approve for payroll')"), { pauseAfter: 1000 }));
      await step("ravi done", () => ring(page, css(page, "summary:has-text('Ravi Patel')"), 1600, { pad: 4 }));
    }),

  "pr-05-payroll": appScene("pr-05-payroll", STOPS, 5,
    { eyebrow: "Payroll", title: "Payroll in <em>one click.</em>", body: "Approved hours by employee, job and cost code.", chips: ["CSV", "QuickBooks", "Wagepoint", "Dayforce", "ADP"] },
    BODY.payroll),

  "pr-06-brand": appScene("pr-06-brand", STOPS, 6,
    { eyebrow: "White-label", title: "Your name. <em>Your colours.</em>", body: "Each company gets its own logo, colours and rules.", chips: ["Logo & colours", "Overtime rules by province"] },
    async (page) => {
      await pause(page, 600);
      await step("branding", () => ring(page, sec(page, "Branding").locator(".card"), 2400));
      await step("rules", () => ring(page, css(page, 'select[name="labourRuleSet"]'), 1600, { pad: 4 }));
    }, { setup: async (page) => { await signIn(page, "u-claire"); await open(page, "laptop", "/admin/settings"); } }),

  "pr-07-close": slideScene("pr-07-close", promoClose, STOPS, 7),
};
