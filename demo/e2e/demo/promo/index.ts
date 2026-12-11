// The promo (~70 s, one pass through the product): DEMO_VIDEO=promo → demo-output/promo/.
// Record it on a fresh local copy at its time: `bash local-app/timeclock-local.sh start promo`.
import type { Video } from "../videos";
import { openStage } from "../stage";
import type { Cue, Mood } from "../sound";
import { NARRATION, VOICE_DELAY_MS } from "./narration";
import { SCENES } from "./scenes";

const MOODS: Record<string, Mood> = {
  "pr-00-intro": "excite", "pr-01-phone": "excite", "pr-02-kiosk": "lift", "pr-03-dashboard": "lift",
  "pr-04-timesheets": "lift", "pr-05-payroll": "excite", "pr-06-brand": "lift", "pr-07-close": "excite",
};

const SFX: Record<string, Cue[]> = {
  "pr-00-intro": [{ file: "rumble", at: 0, volume: 0.55 }, { file: "punch", at: 1.35, volume: 0.85 }],
  "pr-01-phone": [{ file: "whoosh", at: 0, volume: 0.45 }],
  "pr-02-kiosk": [{ file: "beep", at: 0.1, volume: 0.4 }],
  "pr-03-dashboard": [{ file: "whoosh", at: 0, volume: 0.4 }],
  "pr-05-payroll": [{ file: "chime", at: 0.1, volume: 0.5 }],
  "pr-07-close": [{ file: "whistle", at: 0.3, volume: 0.6 }],
};

export const PROMO: Video = {
  scenes: SCENES,
  narration: NARRATION,
  voiceDelayMs: VOICE_DELAY_MS,
  speed: [],
  outputFile: "timeclock-promo.mp4",
  title: "TimeClock — the time clock built for construction crews",
  snippets: {},
  moods: MOODS,
  sfx: SFX,
  prepare: (page) => openStage(page),
};
