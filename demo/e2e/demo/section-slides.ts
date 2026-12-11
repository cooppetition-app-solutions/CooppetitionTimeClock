// Opening and closing title slides for each section video (snippet). They are recorded at the
// end of their video's run and marked snippet-only, so the full videos are unchanged; each
// snippet is wrapped as [intro, …scenes, outro]. Lines stay factual — each one only names what
// that section's video shows.
import type { SceneFn } from "./types";
import { inScene, longPause, step } from "./helpers";
import { CTA, sectionClose, sectionIntro } from "./slides";
import { showSlide } from "./stage";
import type { Cue, Mood } from "./sound";

export type Section = {
  key: string;            // scene ids: <prefix>sn-<key>-intro / -outro
  name: string;           // spoken + shown, e.g. "Scheduling"
  headline: string;       // HTML; <em> marks the accent words
  chips: string[];
  intro: string;          // narration over the opening slide
  outroSub: string;       // one line under the logo on the closing slide
};

const slideScene = (id: string, html: () => string): SceneFn => async (page) => {
  inScene(id);
  await step(`show ${id}`, () => showSlide(page, html()), 30_000);
  await longPause(page, 3000); // the spec holds the slide until its narration ends
};

/** Scenes, narration, moods and sound cues for a list of sections. */
export function sectionParts(prefix: string, appLabel: string, sections: Section[], outro: (name: string) => string) {
  const scenes: Record<string, SceneFn> = {};
  const narration: Record<string, string> = {};
  const moods: Record<string, Mood> = {};
  const sfx: Record<string, Cue[]> = {};
  const ids = (s: Section) => ({ intro: `${prefix}sn-${s.key}-intro`, outro: `${prefix}sn-${s.key}-outro` });
  for (const s of sections) {
    const { intro, outro: out } = ids(s);
    scenes[intro] = slideScene(intro, () => sectionIntro(appLabel, s.name, s.headline, s.chips));
    scenes[out] = slideScene(out, () => sectionClose(s.outroSub, CTA));
    narration[intro] = s.intro;
    narration[out] = outro(s.name);
    moods[intro] = "excite";
    moods[out] = "lift";
    sfx[intro] = [{ file: "punch", at: 0.9, volume: 0.6 }];
    sfx[out] = [{ file: "chime", at: 0.2, volume: 0.6 }];
  }
  const wrap = (s: Section, sceneIds: string[]) => [ids(s).intro, ...sceneIds, ids(s).outro];
  return { scenes, narration, moods, sfx, ids: Object.keys(scenes), wrap };
}
