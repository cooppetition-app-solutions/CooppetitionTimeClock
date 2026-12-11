// The crew video (employees, foremen, the site kiosk): DEMO_VIDEO=crew → demo-output/crew/.
// Record it on a fresh local copy at its time: `bash local-app/timeclock-local.sh start crew`.
import type { Video } from "../videos";
import { openStage } from "../stage";
import { sectionParts, type Section } from "../section-slides";
import type { Cue, Mood } from "../sound";
import { NARRATION, VOICE_DELAY_MS } from "./narration";
import { SCENES } from "./scenes";

const MOODS: Record<string, Mood> = {
  "cr-00-intro": "excite", "cr-01-clock-in": "lift", "cr-02-schedule": "calm", "cr-03-hours": "calm",
  "cr-04-messages": "calm", "cr-05-qr": "lift", "cr-06-offline": "lift", "cr-07-crew": "lift",
  "cr-08-approve": "calm", "cr-09-sites": "calm", "cr-10-kiosk": "excite", "cr-11-close": "excite",
};

const SFX: Record<string, Cue[]> = {
  "cr-00-intro": [{ file: "rumble", at: 0, volume: 0.55 }, { file: "punch", at: 1.35, volume: 0.85 }],
  "cr-01-clock-in": [{ file: "whoosh", at: 0, volume: 0.45 }],
  "cr-05-qr": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "cr-07-crew": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "cr-10-kiosk": [{ file: "chime", at: 0.1, volume: 0.45 }],
  "cr-11-close": [{ file: "whistle", at: 0.3, volume: 0.6 }],
};

const SECTIONS: Section[] = [
  { key: "clock-in", name: "Clocking in", headline: "On the clock <em>in one tap.</em>", chips: ["Today's job", "Task code", "GPS"],
    intro: "TimeClock for crews: Clocking in. Here's how a worker gets on the clock at the job site.", outroSub: "On the clock in one tap, on any phone." },
  { key: "my-time", name: "Schedule, hours and messages", headline: "Your week, <em>your hours.</em>", chips: ["Schedule", "Hours", "Messages"],
    intro: "TimeClock for crews: Schedule, hours and messages. Everything a worker needs, on their phone.", outroSub: "Your week and your hours, always with you." },
  { key: "qr-offline", name: "QR check-in and no-signal mode", headline: "Any site. <em>Any signal.</em>", chips: ["QR at the gate", "Saved on the phone"],
    intro: "TimeClock for crews: QR check-in and no-signal mode. Clocking in on the toughest sites.", outroSub: "Any site, any signal." },
  { key: "foremen", name: "Foreman tools", headline: "Run your crew <em>from the site.</em>", chips: ["Crew today", "Approvals", "Site settings"],
    intro: "TimeClock for crews: Foreman tools. Everything a foreman needs to run the crew from the site.", outroSub: "Your crew, run from the site." },
  { key: "kiosk", name: "The site kiosk", headline: "No phone? <em>Use the kiosk.</em>", chips: ["PIN pad", "Locked to the site"],
    intro: "TimeClock for crews: the site kiosk. Clocking in for workers without a phone.", outroSub: "One tablet, every worker on the clock." },
];
const PARTS = sectionParts("cr-", "TimeClock for crews", SECTIONS,
  (name) => `That's ${name.replace(/^the /i, "the ")} in TimeClock. Book a demo at cooppetition.com.`);
const SNIPPET_SCENES = [
  ["cr-01-clock-in"], ["cr-02-schedule", "cr-03-hours", "cr-04-messages"], ["cr-05-qr", "cr-06-offline"],
  ["cr-07-crew", "cr-08-approve", "cr-09-sites"], ["cr-10-kiosk"],
];

export const CREW: Video = {
  scenes: { ...SCENES, ...PARTS.scenes },
  narration: { ...NARRATION, ...PARTS.narration },
  voiceDelayMs: VOICE_DELAY_MS,
  speed: [],
  outputFile: "timeclock-crew-demo.mp4",
  title: "TimeClock — for crews and foremen",
  snippets: Object.fromEntries(SECTIONS.map((s, i) => [`${String(i + 1).padStart(2, "0")}-${s.key}`, PARTS.wrap(s, SNIPPET_SCENES[i])])),
  snippetOnly: PARTS.ids,
  moods: { ...MOODS, ...PARTS.moods },
  sfx: { ...SFX, ...PARTS.sfx },
  prepare: (page) => openStage(page),
};
