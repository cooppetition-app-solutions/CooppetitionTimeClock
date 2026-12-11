// The office video (owners, admins, payroll): DEMO_VIDEO=office (the default) → demo-output/office/.
// Record it on a fresh local copy at its time: `bash local-app/timeclock-local.sh start office`.
import type { Video } from "../videos";
import { openStage } from "../stage";
import { sectionParts, type Section } from "../section-slides";
import type { Cue, Mood } from "../sound";
import { NARRATION, VOICE_DELAY_MS } from "./narration";
import { SCENES } from "./scenes";

// Music energy per scene: calm while a screen is read, lift when moving along, excite for the big moments.
const MOODS: Record<string, Mood> = {
  "of-00-intro": "excite", "of-01-dashboard": "lift", "of-02-schedule": "lift", "of-03-jobs": "calm",
  "of-04-people": "calm", "of-05-timesheets": "calm", "of-06-payroll": "lift", "of-07-messages": "lift",
  "of-08-brand": "calm", "of-09-integrations": "calm", "of-10-close": "excite",
};

// Job-site sounds, seconds from the start of each scene's clip (before its voice starts).
const SFX: Record<string, Cue[]> = {
  "of-00-intro": [{ file: "rumble", at: 0, volume: 0.55 }, { file: "punch", at: 1.35, volume: 0.85 }],
  "of-01-dashboard": [{ file: "whoosh", at: 0, volume: 0.45 }],
  "of-03-jobs": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "of-05-timesheets": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "of-06-payroll": [{ file: "punch", at: 0.15, volume: 0.45 }],
  "of-07-messages": [{ file: "chime", at: 0.1, volume: 0.45 }],
  "of-10-close": [{ file: "whistle", at: 0.3, volume: 0.6 }],
};

const SECTIONS: Section[] = [
  { key: "on-site", name: "On site now", headline: "Who's on site, <em>right now.</em>", chips: ["Headcount", "By job", "Flags"],
    intro: "TimeClock for the office: On site now. See who's working, and where, at a glance.", outroSub: "Every crew, every site, at a glance." },
  { key: "schedule", name: "Scheduling", headline: "Plan the week <em>in one grid.</em>", chips: ["Week view", "No double-booking", "Notify the worker"],
    intro: "TimeClock for the office: Scheduling. Here's how you plan the week for every crew.", outroSub: "The whole week, planned in one grid." },
  { key: "jobs", name: "Jobs and sites", headline: "Every site has <em>a fence.</em>", chips: ["Geofence", "QR code", "Kiosk"],
    intro: "TimeClock for the office: Jobs and sites. Here's how each site checks that crews are really there.", outroSub: "Every site, with its own check-in rules." },
  { key: "people", name: "People", headline: "Four roles, <em>one team.</em>", chips: ["Roles", "Pay rates", "Kiosk PINs"],
    intro: "TimeClock for the office: People. Your whole team, and what each person can do.", outroSub: "The right tools for every role." },
  { key: "timesheets", name: "Timesheets", headline: "Approve hours <em>you can trust.</em>", chips: ["Overtime", "Break rules", "Two-step approval"],
    intro: "TimeClock for the office: Timesheets. Here's how hours get checked and approved.", outroSub: "Hours you can trust, approved in two steps." },
  { key: "payroll", name: "Payroll export", headline: "Payroll in <em>one click.</em>", chips: ["Approved hours only", "CSV", "Payroll connections"],
    intro: "TimeClock for the office: Payroll export. Here's how approved hours get to payroll.", outroSub: "Approved hours, ready for payroll." },
  { key: "messages", name: "Messages", headline: "One message, <em>whole crew.</em>", chips: ["Company", "Job crew", "One person"],
    intro: "TimeClock for the office: Messages. Here's how you reach the crew.", outroSub: "The right people, told at once." },
  { key: "brand", name: "Branding and rules", headline: "Your name. <em>Your colours.</em>", chips: ["White-label", "Provincial rules", "Integrations"],
    intro: "TimeClock for the office: Branding and rules. Make it yours, with the right rules for where you build.", outroSub: "Your brand, your rules." },
];
const PARTS = sectionParts("of-", "TimeClock for the office", SECTIONS,
  (name) => `That's ${name} in TimeClock. Book a demo at cooppetition.com.`);
const SNIPPET_SCENES = [
  ["of-01-dashboard"], ["of-02-schedule"], ["of-03-jobs"], ["of-04-people"],
  ["of-05-timesheets"], ["of-06-payroll"], ["of-07-messages"], ["of-08-brand", "of-09-integrations"],
];

export const OFFICE: Video = {
  scenes: { ...SCENES, ...PARTS.scenes },
  narration: { ...NARRATION, ...PARTS.narration },
  voiceDelayMs: VOICE_DELAY_MS,
  speed: [],
  outputFile: "timeclock-office-demo.mp4",
  title: "TimeClock — for the office",
  snippets: Object.fromEntries(SECTIONS.map((s, i) => [`${String(i + 1).padStart(2, "0")}-${s.key}`, PARTS.wrap(s, SNIPPET_SCENES[i])])),
  snippetOnly: PARTS.ids,
  moods: { ...MOODS, ...PARTS.moods },
  sfx: { ...SFX, ...PARTS.sfx },
  prepare: (page) => openStage(page),
};
