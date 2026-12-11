// The teaser (~40 s, for social posts): DEMO_VIDEO=teaser → demo-output/teaser/.
// Record it on a fresh local copy at its time: `bash local-app/timeclock-local.sh start teaser`.
// It reuses the promo's scene bodies with its own ids, so its voice and pacing stay separate.
import type { Video } from "../videos";
import type { SceneFn } from "../types";
import { openStage, signIn, standAt, open } from "../stage";
import { appScene, slideScene } from "../appscene";
import { promoClose, promoIntro } from "../slides";
import type { Cue, Mood } from "../sound";
import { BODY } from "../promo/scenes";

const STOPS = ["CLOCK IN", "Clock in", "On site", "Payroll", "CLOCK OUT"];

const SCENES: Record<string, SceneFn> = {
  "tz-00-intro": slideScene("tz-00-intro", promoIntro, STOPS, 0),
  "tz-01-clock-in": appScene("tz-01-clock-in", STOPS, 1,
    { eyebrow: "Clock in from the site", title: "One tap. <em>On the clock.</em>", body: "GPS confirms they're on site." },
    BODY.clockIn,
    { fromSlide: true, setup: async (page) => { await signIn(page, "u-mei"); await standAt(page, 49.2681, -123.1587); await open(page, "phone", "/me"); } }),
  "tz-02-dashboard": appScene("tz-02-dashboard", STOPS, 2,
    { eyebrow: "For the office", title: "Who's on site, <em>right now.</em>", body: "Live headcount by job." },
    BODY.dashboard,
    { setup: async (page) => { await signIn(page, "u-dana"); await open(page, "laptop", "/admin"); } }),
  "tz-03-payroll": appScene("tz-03-payroll", STOPS, 3,
    { eyebrow: "Payroll", title: "Payroll in <em>one click.</em>", body: "Approved hours, ready to export." },
    BODY.payroll),
  "tz-04-close": slideScene("tz-04-close", promoClose, STOPS, 4),
};

const NARRATION: Record<string, string> = {
  "tz-00-intro": "Who's on site right now? Meet TimeClock, built for construction crews.",
  "tz-01-clock-in": "Crews clock in from the site in one tap, with GPS to prove it.",
  "tz-02-dashboard": "The office sees every crew, live.",
  "tz-03-payroll": "And approved hours export for payroll in one click.",
  "tz-04-close": "TimeClock. Book a demo at cooppetition.com.",
};

const MOODS: Record<string, Mood> = {
  "tz-00-intro": "excite", "tz-01-clock-in": "excite", "tz-02-dashboard": "lift", "tz-03-payroll": "excite", "tz-04-close": "excite",
};
const SFX: Record<string, Cue[]> = {
  "tz-00-intro": [{ file: "rumble", at: 0, volume: 0.55 }, { file: "punch", at: 1.35, volume: 0.85 }],
  "tz-01-clock-in": [{ file: "whoosh", at: 0, volume: 0.45 }],
  "tz-03-payroll": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "tz-04-close": [{ file: "whistle", at: 0.3, volume: 0.6 }],
};

export const TEASER: Video = {
  scenes: SCENES,
  narration: NARRATION,
  voiceDelayMs: { "tz-00-intro": 2200, "tz-04-close": 1000 },
  speed: [],
  outputFile: "timeclock-teaser.mp4",
  title: "TimeClock — teaser",
  snippets: {},
  moods: MOODS,
  sfx: SFX,
  prepare: (page) => openStage(page),
};
