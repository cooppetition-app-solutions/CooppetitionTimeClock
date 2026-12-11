// Every video this project builds. Each one has its own scenes, narration, moods, sound cues,
// snippets and output file; pick one with DEMO_VIDEO=<id> (outputs land in demo-output/<id>/).
//   DEMO_VIDEO=office   (default)  owners, admins and payroll, on the laptop
//   DEMO_VIDEO=crew                employees, foremen and the site kiosk, on phone and tablet
//   DEMO_VIDEO=promo               ~70 s promotional video, the whole product in one pass
//   DEMO_VIDEO=teaser              ~40 s teaser for social posts
import type { Page } from "@playwright/test";
import type { SceneFn, SceneSpeed } from "./types";
import type { Cue, Mood } from "./sound";
import { VIDEO_ID } from "./video";
import { OFFICE } from "./office";
import { CREW } from "./crew";
import { PROMO } from "./promo";
import { TEASER } from "./teaser";

export type Video = {
  scenes: Record<string, SceneFn>;
  narration: Record<string, string>;
  voiceDelayMs: Record<string, number>;
  speed: SceneSpeed[];
  snippets: Record<string, string[]>;
  outputFile: string;
  title?: string;
  /** Scenes recorded only for snippets (e.g. per-section title slides): left out of the full video. */
  snippetOnly?: string[];
  /** Music energy per scene id (default calm). */
  moods?: Record<string, Mood>;
  /** Sound effects per scene id, seconds from the start of that scene's clip. */
  sfx?: Record<string, Cue[]>;
  /** Warm-up before the clock starts (load the page the first scene opens on). */
  prepare?: (page: Page) => Promise<void>;
};

const VIDEOS: Record<string, Video> = { office: OFFICE, crew: CREW, promo: PROMO, teaser: TEASER };

if (!VIDEOS[VIDEO_ID]) throw new Error(`DEMO_VIDEO=${VIDEO_ID} is not registered in e2e/demo/videos.ts (have: ${Object.keys(VIDEOS).join(", ")})`);
export const VIDEO = VIDEOS[VIDEO_ID];
export const sceneIds = Object.keys(VIDEO.scenes);
