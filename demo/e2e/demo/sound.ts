// Music moods and sound-effect cues, per scene. Used at `assemble` time only (no re-record):
// scripts/demo-record.ts composes an original score for each edit whose energy follows the
// scenes' moods (assets/music/compose.py), and lays the job-site sound effects (assets/sfx/) at
// the times given, relative to the start of the scene's clip.
//   calm   — warm pads, a gentle mallet line, soft shaker: for reading a screen
//   lift   — adds bass, a light beat and guitar strums: moving along
//   excite — full beat, the lead theme, claps: openings, big moments, the close
export type Mood = "calm" | "lift" | "excite";
// punch    the time clock taking a card: a soft thump and a "ka-chunk"
// beep     the kiosk's confirm beep, two short soft tones
// chime    a two-tone chime for a new section
// whoosh   a soft air whoosh for slide transitions
// rumble   a low job-site swell (engines, distant machinery) under the opening slide
// whistle  a short, soft end-of-shift whistle under the closing slide
export type SfxName = "punch" | "beep" | "chime" | "whoosh" | "rumble" | "whistle";
export type Cue = { file: SfxName; at: number; volume?: number };
