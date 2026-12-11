import type { Page } from "@playwright/test";

/** One scene drives one feature and leaves the app ready for the next scene. */
export type SceneFn = (page: Page) => Promise<void>;

/**
 * Speed segments on a proportional 0–10 scale of the scene's recorded length.
 * { from: 1, to: 6, speed: 15 } = the 10%–60% stretch plays 15x faster.
 * Gaps default to 1x. Rule of thumb: 10–15x spinners, 4–8x scrolling/page
 * loads, 1x anything a viewer needs to read.
 */
export type SpeedSegment = { from: number; to: number; speed: number };
export type SceneSpeed = { id: string; speed: SpeedSegment[] };

export type SceneTimestamp = { id: string; start: number; end: number };
