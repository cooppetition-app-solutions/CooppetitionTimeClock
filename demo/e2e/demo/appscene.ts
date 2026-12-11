// Shared scene wrappers for every video.
import type { Page } from "@playwright/test";
import type { SceneFn } from "./types";
import { inScene, longPause, step } from "./helpers";
import { caption, hideSlide, progress, showSlide, type Caption } from "./stage";

/** A scene inside the app: sets the caption and the shift-progress hat, then runs `body`. */
export function appScene(id: string, stops: string[], stop: number, cap: Caption, body: (page: Page) => Promise<void>, opts: { fromSlide?: boolean; setup?: (page: Page) => Promise<void> } = {}): SceneFn {
  return async (page) => {
    inScene(id);
    // Load the scene's screen first (under the slide, if one is up), then reveal it.
    if (opts.setup) await step("setup", () => opts.setup!(page), 30_000);
    if (opts.fromSlide) await step("hide slide", () => hideSlide(page));
    await step("caption", async () => { await caption(page, cap); await progress(page, stops, stop); });
    await body(page);
  };
}

/** A full-screen title slide; the spec holds it until its narration ends. */
export function slideScene(id: string, html: () => string, stops?: string[], stop?: number): SceneFn {
  return async (page) => {
    inScene(id);
    await step("show slide", async () => {
      await showSlide(page, html());
      if (stops) await progress(page, stops, stop!);
    }, 30_000);
    await longPause(page, 4000);
  };
}
