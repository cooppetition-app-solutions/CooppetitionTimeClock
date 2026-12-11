#!/usr/bin/env -S npx tsx
// The non-browser half of the demo pipeline.
//
//   npx tsx scripts/demo-record.ts check      verify ffmpeg / ffprobe / edge-tts
//   npx tsx scripts/demo-record.ts voice      narration.ts -> demo-output/voice/<id>.mp3
//   npx tsx scripts/demo-record.ts assemble   raw.webm + timestamps + voice + speed -> final mp4
//   npx tsx scripts/demo-record.ts qa         sync report, stills per narration start, QA prompt
//   npx tsx scripts/demo-record.ts all        voice + assemble + qa
//   npx tsx scripts/demo-record.ts snippets   one short video per section (e2e/demo/snippets.ts)
//
// Flags: --force (regenerate every voice file), --scenes=a,b (assemble a cut-down edit),
//        --out=name.mp4 (write that edit to demo-output/name.mp4, with its own timeline)
//
// Two rules this file exists to enforce:
//   1. Never use ffmpeg's -shortest. It silently truncates the longer stream.
//   2. Every clip's audio is padded to EXACTLY its video duration before
//      concatenation (apad=whole_dur). ffmpeg starts each concatenated clip's
//      audio where the previous clip's AUDIO ended, not where its video
//      starts, so any shortfall compounds into progressive drift.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { DEMO_CONFIG } from "../demo.config";
import { OUT_DIR } from "../e2e/demo/video";
import { VIDEO } from "../e2e/demo/videos";
import type { SceneTimestamp, SpeedSegment } from "../e2e/demo/types";

const OUT = path.resolve(OUT_DIR);
const { narration: NARRATION, voiceDelayMs: VOICE_DELAY_MS, snippets: SNIPPETS, speed: SPEED } = VIDEO;
const VOICE_DIR = path.join(OUT, "voice");
const CLIP_DIR = path.join(OUT, "clips");
const QA_DIR = path.join(OUT, "qa");
const RAW = path.join(OUT, "raw.webm");
const TIMESTAMPS = path.join(OUT, "scene-timestamps.json");
const MANIFEST = path.join(VOICE_DIR, "manifest.json");
let FINAL = path.join(OUT, VIDEO.outputFile);
let TIMELINE = path.join(OUT, "timeline.json");
const FPS = DEMO_CONFIG.fps;

const args = process.argv.slice(2);
const cmd = args[0] ?? "help";
const flag = (name: string) => args.find((a) => a === `--${name}` || a.startsWith(`--${name}=`));
const flagValue = (name: string) => flag(name)?.split("=")[1];
// --out: a cut-down edit gets its own file and timeline, leaving the main video alone.
if (flagValue("out")) {
  FINAL = path.join(OUT, flagValue("out")!);
  TIMELINE = FINAL.replace(/\.mp4$/, ".timeline.json");
}

// ---------------------------------------------------------------- utilities
function run(bin: string, argv: string[], quiet = true) {
  const r = spawnSync(bin, argv, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  if (r.status !== 0) {
    const tail = (r.stderr || r.stdout || "").split("\n").slice(-25).join("\n");
    throw new Error(`${bin} ${argv.join(" ")}\n--- exit ${r.status} ---\n${tail}`);
  }
  if (!quiet) process.stdout.write(r.stdout);
  return r.stdout;
}
const has = (bin: string) => spawnSync(bin, ["--version"], { encoding: "utf8" }).status === 0
  || spawnSync(bin, ["-version"], { encoding: "utf8" }).status === 0;
const ffmpeg = (argv: string[]) => run("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...argv]);
function duration(file: string, stream?: "v:0" | "a:0"): number {
  const sel = stream ? ["-select_streams", stream, "-show_entries", "stream=duration"] : ["-show_entries", "format=duration"];
  const out = run("ffprobe", ["-v", "error", ...sel, "-of", "default=nw=1:nk=1", file]).trim().split("\n")[0];
  const d = parseFloat(out);
  if (Number.isFinite(d)) return d;
  // webm/mkv streams often carry no per-stream duration; use the container's.
  return parseFloat(run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file])) || 0;
}
const frames = (sec: number) => Math.ceil(sec * FPS - 1e-6) / FPS; // round up to a whole frame
const hash = (s: string) => crypto.createHash("sha1").update(s).digest("hex").slice(0, 12);
const readJson = <T>(f: string, fallback: T): T => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, "utf8")) : fallback);
const fmt = (s: number) => {
  const m = Math.floor(s / 60);
  return `${m}:${(s - m * 60).toFixed(1).padStart(4, "0")}`;
};

// -------------------------------------------------------------------- check
function check() {
  const rows: [string, boolean, string][] = [
    ["ffmpeg", has("ffmpeg"), "brew install ffmpeg | winget install Gyan.FFmpeg | apt install ffmpeg"],
    ["ffprobe", has("ffprobe"), "ships with ffmpeg"],
    ["edge-tts", has("edge-tts"), "pip install -U edge-tts"],
  ];
  for (const [name, ok, fix] of rows) console.log(`${ok ? "✓" : "✗"} ${name}${ok ? "" : `  →  ${fix}`}`);
  if (!rows[2][1]) console.log("  (without edge-tts, `voice` falls back to espeak, then to silent placeholders)");
  if (!rows[0][1] || !rows[1][1]) process.exit(1);
}

// -------------------------------------------------------------------- voice
/** The text as the voice should say it (DEMO_CONFIG.say); subtitles keep the written form. */
const SAY = (DEMO_CONFIG as { say?: Record<string, string> }).say ?? {};
const spoken = (text: string) => Object.entries(SAY).reduce((t, [from, to]) => t.split(from).join(to), text);

type VoiceEntry = { id: string; text: string; engine: string; key: string; duration: number };

function synthesize(id: string, text: string, file: string): string {
  const tmpTxt = path.join(VOICE_DIR, `${id}.txt`);
  fs.writeFileSync(tmpTxt, spoken(text));
  // 1. edge-tts — free neural voices, no key. If it 403s, `pip install -U edge-tts`.
  if (has("edge-tts")) {
    // edge-tts ignores HTTPS_PROXY unless told; pass it through when set.
    const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
    const r = spawnSync("edge-tts", [...(proxy ? ["--proxy", proxy] : []), "--file", tmpTxt, "--voice", DEMO_CONFIG.voice, `--rate=${DEMO_CONFIG.rate}`, "--write-media", file], { encoding: "utf8", timeout: 60_000 });
    if (r.status === 0 && fs.existsSync(file) && fs.statSync(file).size > 1000) return "edge-tts";
    console.warn(`  edge-tts failed for ${id}: ${(r.stderr || "").trim().split("\n").pop()}`);
  }
  // 2. Piper (local neural TTS) when PIPER_MODEL points at a .onnx voice.
  if (process.env.PIPER_MODEL && has("piper")) {
    const wav = file.replace(/\.mp3$/, ".wav");
    const r = spawnSync("piper", ["--model", process.env.PIPER_MODEL, "--output_file", wav], { input: text, encoding: "utf8" });
    if (r.status === 0) {
      ffmpeg(["-i", wav, "-ar", "48000", "-ac", "2", file]);
      fs.rmSync(wav, { force: true });
      return "piper";
    }
  }
  // 3. espeak-ng / espeak — robotic, but real speech for timing rehearsals.
  for (const bin of ["espeak-ng", "espeak"]) {
    if (!has(bin)) continue;
    const wav = file.replace(/\.mp3$/, ".wav");
    const r = spawnSync(bin, ["-s", "165", "-w", wav, "-f", tmpTxt], { encoding: "utf8" });
    if (r.status === 0) {
      ffmpeg(["-i", wav, "-ar", "48000", "-ac", "2", file]);
      fs.rmSync(wav, { force: true });
      return bin;
    }
  }
  // 4. Placeholder at a natural reading pace (~2.6 words/s): a short beep where
  //    the line starts, then silence, so timing, padding and subtitles can be
  //    rehearsed — and sync checked by ear — with no TTS at all.
  const words = text.trim().split(/\s+/).length;
  const sec = Math.max(1.5, words / 2.6);
  ffmpeg([
    "-f", "lavfi", "-i", "sine=frequency=880:sample_rate=48000:duration=0.18",
    "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo",
    "-filter_complex", `[0:a]volume=0.4,aformat=channel_layouts=stereo[b];[b][1:a]concat=n=2:v=0:a=1,atrim=0:${sec.toFixed(2)}[a]`,
    "-map", "[a]", "-c:a", "libmp3lame", "-b:a", "96k", file,
  ]);
  return "placeholder-beep";
}

function voice() {
  fs.mkdirSync(VOICE_DIR, { recursive: true });
  const force = !!flag("force");
  const manifest = readJson<Record<string, VoiceEntry>>(MANIFEST, {});
  const t0 = Date.now();
  for (const [id, text] of Object.entries(NARRATION)) {
    const file = path.join(VOICE_DIR, `${id}.mp3`);
    const key = hash(`${DEMO_CONFIG.voice}|${DEMO_CONFIG.rate}|${spoken(text)}`);
    const prev = manifest[id];
    if (!force && prev?.key === key && !prev.engine.includes("placeholder") && fs.existsSync(file)) {
      console.log(`= ${id} (unchanged)`);
      continue;
    }
    // The TTS service occasionally returns a truncated clip that is still a valid mp3. Speech
    // runs ~2.5 words/s, so anything far shorter than words × 0.2 s is retried.
    const minSec = text.split(/\s+/).length * 0.2;
    let engine = synthesize(id, text, file);
    for (let tries = 0; engine === "edge-tts" && duration(file) < minSec && tries < 3; tries++) {
      console.warn(`  ${id}: ${duration(file).toFixed(1)}s is too short for ${text.split(/\s+/).length} words — retrying`);
      engine = synthesize(id, text, file);
    }
    fs.rmSync(path.join(VOICE_DIR, `${id}.txt`), { force: true });
    manifest[id] = { id, text, engine, key, duration: duration(file) };
    console.log(`${engine === "edge-tts" ? "✓" : "~"} ${id}  ${manifest[id].duration.toFixed(1)}s  [${engine}]`);
  }
  // Drop voices whose scene no longer has narration.
  for (const id of Object.keys(manifest)) if (!(id in NARRATION)) delete manifest[id];
  fs.writeFileSync(MANIFEST, JSON.stringify(manifest, null, 2));
  const fallback = Object.values(manifest).filter((v) => v.engine !== "edge-tts");
  if (fallback.length) console.warn(`\n${fallback.length} line(s) used a fallback voice — not for publishing.`);
  console.log(`voice done in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

// ----------------------------------------------------------------- assemble
type TimelineRow = {
  id: string;
  srcStart: number; srcEnd: number;
  outStart: number; outEnd: number;
  narrationStart: number | null; narrationEnd: number | null;
  delayMs: number; frozenTail: number; text: string;
};

/** Turn proportional 0–10 segments into contiguous absolute ranges covering the scene. */
function segmentsFor(id: string, sceneDur: number): { from: number; to: number; speed: number }[] {
  const conf = (SPEED.find((s) => s.id === id)?.speed ?? []).slice().sort((a, b) => a.from - b.from);
  const out: SpeedSegment[] = [];
  let cursor = 0;
  for (const s of conf) {
    const from = Math.max(cursor, Math.min(10, s.from));
    const to = Math.max(from, Math.min(10, s.to));
    if (from > cursor) out.push({ from: cursor, to: from, speed: 1 });
    if (to > from) out.push({ from, to, speed: Math.max(0.25, s.speed) });
    cursor = to;
  }
  if (cursor < 10) out.push({ from: cursor, to: 10, speed: 1 });
  return out
    .map((s) => ({ from: (s.from / 10) * sceneDur, to: (s.to / 10) * sceneDur, speed: s.speed }))
    .filter((s) => s.to - s.from > 1 / FPS);
}

function srtTime(s: number) {
  const ms = Math.round(s * 1000);
  const h = Math.floor(ms / 3_600_000), m = Math.floor((ms % 3_600_000) / 60_000);
  const sec = Math.floor((ms % 60_000) / 1000), r = ms % 1000;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(r).padStart(3, "0")}`;
}

/** Split a narration line into cues of at most two ~42-char lines, timed by character share. */
function cues(text: string, start: number, end: number) {
  // Balanced split: as many cues as needed, each about the same length.
  const words = text.split(/\s+/);
  const n = Math.max(1, Math.ceil(text.length / 84));
  const target = text.length / n;
  const chunks: string[] = [];
  let cur = "";
  for (const w of words) {
    if (cur && chunks.length < n - 1 && (cur + " " + w).length > target) { chunks.push(cur); cur = w; } else cur = cur ? `${cur} ${w}` : w;
  }
  if (cur) chunks.push(cur);
  const total = chunks.reduce((n, c) => n + c.length, 0);
  let t = start;
  return chunks.map((c) => {
    const d = ((end - start) * c.length) / total;
    const lines: string[] = [];
    let line = "";
    for (const w of c.split(" ")) {
      if ((line + " " + w).trim().length > 42 && line) { lines.push(line.trim()); line = w; } else line += " " + w;
    }
    lines.push(line.trim());
    const cue = { start: t, end: t + d, text: lines.join("\n") };
    t += d;
    return cue;
  });
}

/** Dip-to-colour at both ends of a clip (DEMO_CONFIG.transition). Timings never move, so sync is unaffected. */
function dip(total: number) {
  const t = (DEMO_CONFIG as { transition?: { sec: number; color: string } }).transition;
  if (!t || !t.sec || total < t.sec * 4) return "";
  const c = "0x" + t.color.replace("#", "");
  return `,fade=t=in:st=0:d=${t.sec}:color=${c},fade=t=out:st=${(total - t.sec).toFixed(3)}:d=${t.sec}:color=${c}`;
}

/**
 * The sound bed under the narration, built for each edit (full video or snippet):
 *  - Music (DEMO_CONFIG.music). With `adaptive: true` an original score is composed for this edit
 *    by assets/music/compose.py, its energy following each scene's mood (VIDEO.moods: calm, lift,
 *    excite) — cached by the cue list, so re-assembling is quick. Otherwise `file` is looped.
 *    Faded in and out, and ducked by the narration with a sidechain compressor.
 *  - Job-site sound effects (VIDEO.sfx: card punch, keypad beep, chime…), generated once by
 *    assets/sfx/make_sfx.py and laid at their scene-relative times. They sit outside the ducking,
 *    and are placed before each scene's voice starts.
 * Video is stream-copied; only the audio is re-encoded.
 */
const COMPOSER = path.resolve("assets/music/compose.py");
const SFX_DIR = path.resolve("assets/sfx");
const SFX_MAKER = path.join(SFX_DIR, "make_sfx.py");

function musicFor(timeline: TimelineRow[], d: number): { file: string; loop: boolean } | null {
  const m = (DEMO_CONFIG as { music?: { adaptive?: boolean; file: string; volume: number } | null }).music;
  if (!m) return null;
  if (m.adaptive && fs.existsSync(COMPOSER)) {
    const cues = timeline.map((r) => ({ id: r.id, start: r.outStart, end: r.outEnd, mood: VIDEO.moods?.[r.id] ?? "calm" }));
    const dir = path.join(OUT, "music");
    fs.mkdirSync(dir, { recursive: true });
    const key = hash(JSON.stringify(cues) + d.toFixed(2) + fs.readFileSync(COMPOSER, "utf8"));
    const file = path.join(dir, `score-${key}.wav`);
    if (!fs.existsSync(file)) {
      const cueFile = path.join(dir, `cues-${key}.json`);
      fs.writeFileSync(cueFile, JSON.stringify({ duration: d, cues }, null, 2));
      run("python3", [COMPOSER, "--cues", cueFile, "--out", file]);
    }
    return { file, loop: false };
  }
  const file = m.file && path.resolve(m.file);
  if (!file || !fs.existsSync(file)) {
    console.warn(`  (music file ${m.file} not found — building without music)`);
    return null;
  }
  return { file, loop: true };
}

function scoreAndSfx(input: string, output: string, timeline: TimelineRow[]) {
  const m = (DEMO_CONFIG as { music?: { volume: number } | null }).music;
  const d = duration(input, "v:0");
  const music = musicFor(timeline, d);
  const cues = timeline.flatMap((r) => (VIDEO.sfx?.[r.id] ?? []).map((c) => ({ ...c, t: r.outStart + c.at })));
  if (cues.length && cues.some((c) => !fs.existsSync(path.join(SFX_DIR, `${c.file}.wav`)))) run("python3", [SFX_MAKER]);
  if (!music && !cues.length) { fs.copyFileSync(input, output); return; }

  // Music and effects form one bed, which the narration ducks smoothly (they dip while the
  // voice speaks and swell back in the gaps), so neither ever fights the voice.
  const inputs: string[] = ["-i", input];
  const f: string[] = [];
  const bed: string[] = [];
  let n = 1;
  if (music) {
    inputs.push(...(music.loop ? ["-stream_loop", "-1"] : []), "-i", music.file);
    f.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,atrim=0:${d.toFixed(3)},volume=${m!.volume},` +
      `afade=t=in:d=1.0,afade=t=out:st=${Math.max(0, d - 3).toFixed(3)}:d=3[m]`);
    bed.push("[m]");
    n++;
  }
  const sv = (DEMO_CONFIG as { sfxVolume?: number }).sfxVolume ?? 1;
  for (const c of cues) {
    inputs.push("-i", path.join(SFX_DIR, `${c.file}.wav`));
    const ms = Math.max(0, Math.round(c.t * 1000));
    f.push(`[${n}:a]aformat=sample_rates=48000:channel_layouts=stereo,volume=${((c.volume ?? 0.7) * sv).toFixed(3)},adelay=${ms}|${ms}[s${n}]`);
    bed.push(`[s${n}]`);
    n++;
  }
  f.push(`${bed.join("")}amix=inputs=${bed.length}:duration=longest:normalize=0,apad=whole_dur=${d.toFixed(3)},atrim=0:${d.toFixed(3)}[bed]`);
  f.push(`[0:a]asplit=2[v1][v2]`);
  f.push(`[bed][v1]sidechaincompress=threshold=0.015:ratio=6:attack=40:release=700:makeup=1[bd]`);
  f.push(`[v2][bd]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`);
  ffmpeg([...inputs, "-filter_complex", f.join(";"), "-map", "0:v", "-map", "[aout]", "-c:v", "copy",
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-ac", "2", "-t", d.toFixed(3), output]);
}

function assemble() {
  if (!fs.existsSync(RAW)) throw new Error(`Missing ${RAW} — run the recording first.`);
  if (!fs.existsSync(TIMESTAMPS)) throw new Error(`Missing ${TIMESTAMPS} — run the recording first.`);
  const t0 = Date.now();
  let stamps: SceneTimestamp[] = readJson(TIMESTAMPS, []);
  const only = flagValue("scenes")?.split(",").filter(Boolean);
  fs.mkdirSync(path.dirname(FINAL), { recursive: true });
  // A cut plays its scenes in the order listed (a snippet's intro may be recorded last);
  // the full video leaves out scenes marked snippet-only.
  if (only?.length) stamps = only.map((id) => stamps.find((s) => s.id === id)).filter((s): s is SceneTimestamp => !!s);
  else stamps = stamps.filter((s) => !(VIDEO.snippetOnly ?? []).includes(s.id));
  const manifest = readJson<Record<string, VoiceEntry>>(MANIFEST, {});
  const { width, height } = DEMO_CONFIG.viewport;

  fs.rmSync(CLIP_DIR, { recursive: true, force: true });
  fs.mkdirSync(CLIP_DIR, { recursive: true });

  // Normalize the recording once: Playwright's webm has variable frame timing
  // and sparse seek points, so seeking straight into it lands on the wrong
  // frame. A constant-frame-rate mp4 with a keyframe every second seeks exactly.
  const norm = path.join(OUT, "raw-cfr.mp4");
  if (!fs.existsSync(norm) || fs.statSync(norm).mtimeMs < fs.statSync(RAW).mtimeMs) {
    ffmpeg([
      "-i", RAW,
      "-vf", `fps=${FPS},scale=${width}:${height}:force_original_aspect_ratio=decrease,pad=${width}:${height}:(ow-iw)/2:(oh-ih)/2,setsar=1`,
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "16", "-g", String(FPS), "-pix_fmt", "yuv420p", "-an", norm,
    ]);
  }

  const timeline: TimelineRow[] = [];
  const srt: string[] = [];
  let outCursor = 0;
  let cueN = 1;

  stamps.forEach((s, i) => {
    const sceneDur = Math.max(1 / FPS, s.end - s.start);
    const segs = segmentsFor(s.id, sceneDur);
    const clipDur = segs.reduce((n, g) => n + (g.to - g.from) / g.speed, 0);

    const voiceFile = path.join(VOICE_DIR, `${s.id}.mp3`);
    const hasVoice = fs.existsSync(voiceFile) && !!NARRATION[s.id];
    const voiceDur = hasVoice ? (manifest[s.id]?.duration || duration(voiceFile)) : 0;
    const delayMs = hasVoice ? (VOICE_DELAY_MS[s.id] ?? DEMO_CONFIG.defaultVoiceDelayMs) : 0;
    const needed = hasVoice ? delayMs / 1000 + voiceDur + DEMO_CONFIG.voiceTailSec : 0;
    const total = frames(Math.max(clipDur, needed));
    const freeze = Math.max(0, total - clipDur);

    // Video: cut the scene from the raw recording, retime each segment, then
    // freeze the last frame if the narration needs longer than the picture.
    const v: string[] = [];
    v.push(`[0:v]setpts=PTS-STARTPTS,split=${segs.length}${segs.map((_, k) => `[s${k}]`).join("")}`);
    segs.forEach((g, k) => v.push(`[s${k}]trim=start=${g.from.toFixed(3)}:end=${g.to.toFixed(3)},setpts=(PTS-STARTPTS)/${g.speed}[v${k}]`));
    v.push(`${segs.map((_, k) => `[v${k}]`).join("")}concat=n=${segs.length}:v=1:a=0,fps=${FPS}[cat]`);
    v.push(`[cat]tpad=stop_mode=clone:stop_duration=${(freeze + 1).toFixed(3)},trim=duration=${total.toFixed(3)},setpts=PTS-STARTPTS,format=yuv420p${dip(total)}[vout]`);

    // Audio: delay the voice, then pad with silence to EXACTLY the clip length.
    const a = hasVoice
      ? `[1:a]aformat=sample_rates=48000:channel_layouts=stereo,adelay=${delayMs}|${delayMs},apad=whole_dur=${total.toFixed(3)},atrim=0:${total.toFixed(3)}[aout]`
      : `[1:a]atrim=0:${total.toFixed(3)}[aout]`;

    const clip = path.join(CLIP_DIR, `${String(i + 1).padStart(2, "0")}-${s.id}.mp4`);
    ffmpeg([
      "-ss", s.start.toFixed(3), "-t", sceneDur.toFixed(3), "-i", norm,
      ...(hasVoice ? ["-i", voiceFile] : ["-f", "lavfi", "-t", total.toFixed(3), "-i", "anullsrc=r=48000:cl=stereo"]),
      "-filter_complex", [...v, a].join(";"),
      "-map", "[vout]", "-map", "[aout]",
      "-c:v", "libx264", "-preset", "veryfast", "-crf", "20", "-r", String(FPS),
      "-c:a", "aac", "-b:a", "160k", "-ar", "48000", "-ac", "2",
      "-t", total.toFixed(3), // a hard cap on both streams — NOT -shortest
      clip,
    ]);

    const vd = duration(clip, "v:0"), ad = duration(clip, "a:0");
    if (Math.abs(vd - ad) > 0.05) console.warn(`  ⚠ ${s.id}: audio ${ad.toFixed(3)}s vs video ${vd.toFixed(3)}s`);
    const realDur = vd || total;

    const nStart = hasVoice ? outCursor + delayMs / 1000 : null;
    const nEnd = hasVoice ? nStart! + voiceDur : null;
    if (hasVoice) for (const c of cues(NARRATION[s.id], nStart!, nEnd!)) srt.push(`${cueN++}\n${srtTime(c.start)} --> ${srtTime(c.end)}\n${c.text}\n`);

    timeline.push({
      id: s.id, srcStart: s.start, srcEnd: s.end,
      outStart: +outCursor.toFixed(3), outEnd: +(outCursor + realDur).toFixed(3),
      narrationStart: nStart && +nStart.toFixed(3), narrationEnd: nEnd && +nEnd.toFixed(3),
      delayMs, frozenTail: +freeze.toFixed(2), text: NARRATION[s.id] ?? "",
    });
    console.log(`✓ ${s.id.padEnd(28)} ${sceneDur.toFixed(1).padStart(5)}s → ${realDur.toFixed(1).padStart(5)}s${freeze > 0.05 ? `  (+${freeze.toFixed(1)}s held for voice)` : ""}${hasVoice && manifest[s.id]?.engine !== "edge-tts" ? `  [${manifest[s.id]?.engine ?? "?"} voice]` : ""}`);
    outCursor += realDur;
  });

  // Concatenate (stream copy — every clip shares codec, size, fps, rate),
  // then mux the subtitles as a SOFT track (mov_text) so muted playback works.
  const list = path.join(CLIP_DIR, "list.txt");
  fs.writeFileSync(list, fs.readdirSync(CLIP_DIR).filter((f) => f.endsWith(".mp4")).sort().map((f) => `file '${path.join(CLIP_DIR, f)}'`).join("\n"));
  const joined = path.join(CLIP_DIR, "joined.mp4");
  ffmpeg(["-f", "concat", "-safe", "0", "-i", list, "-c", "copy", joined]);
  const scored = path.join(CLIP_DIR, "joined-music.mp4");
  scoreAndSfx(joined, scored, timeline);
  const srtFile = FINAL.replace(/\.mp4$/, ".srt");
  fs.writeFileSync(srtFile, srt.join("\n"));
  ffmpeg([
    "-i", scored, "-i", srtFile,
    "-map", "0:v", "-map", "0:a", "-map", "1:s",
    "-c:v", "copy", "-c:a", "copy", "-c:s", "mov_text",
    "-metadata:s:s:0", "language=eng", "-metadata", `title=${VIDEO.title ?? `${DEMO_CONFIG.productName} demo`}`,
    "-movflags", "+faststart", FINAL,
  ]);
  fs.writeFileSync(TIMELINE, JSON.stringify(timeline, null, 2));

  const vd = duration(FINAL, "v:0"), ad = duration(FINAL, "a:0");
  console.log(`\n${path.relative(process.cwd(), FINAL)}  ${fmt(vd)}  (audio ${fmt(ad)}, Δ ${(ad - vd).toFixed(3)}s)  built in ${((Date.now() - t0) / 1000).toFixed(0)}s`);
  if (Math.abs(ad - vd) > 0.2) console.warn("⚠ final audio and video lengths differ — check the per-clip warnings above.");
}

// ----------------------------------------------------------------------- qa
function qa() {
  if (!fs.existsSync(FINAL) || !fs.existsSync(TIMELINE)) throw new Error("Run `assemble` first.");
  const timeline = readJson<TimelineRow[]>(TIMELINE, []);
  fs.rmSync(QA_DIR, { recursive: true, force: true });
  fs.mkdirSync(QA_DIR, { recursive: true });

  // 1. Structural sync check: the drift a model would find, measured directly.
  const problems: string[] = [];
  const vd = duration(FINAL, "v:0"), ad = duration(FINAL, "a:0");
  if (Math.abs(vd - ad) > 0.2) problems.push(`final audio/video length differ by ${(ad - vd).toFixed(2)}s`);
  const expected = timeline.at(-1)?.outEnd ?? 0;
  if (Math.abs(expected - vd) > 0.25) problems.push(`timeline ends at ${expected.toFixed(2)}s but the video is ${vd.toFixed(2)}s (concat drift)`);

  // 2. A still at each narration start (+0.3s): eyeball that picture matches words.
  timeline.forEach((row, i) => {
    const at = (row.narrationStart ?? row.outStart) + 0.3;
    ffmpeg(["-ss", at.toFixed(3), "-i", FINAL, "-frames:v", "1", "-q:v", "3", path.join(QA_DIR, `${String(i + 1).padStart(2, "0")}-${row.id}.jpg`)]);
  });
  const cols = Math.min(4, timeline.length || 1);
  const rows = Math.ceil((timeline.length || 1) / cols);
  ffmpeg(["-pattern_type", "glob", "-i", path.join(QA_DIR, "*.jpg"), "-vf", `scale=480:-1,tile=${cols}x${rows}:padding=6:color=white`, "-frames:v", "1", path.join(QA_DIR, "contact-sheet.jpg")]);

  // 3. The prompt for a video-capable model, with the expected timeline attached.
  const table = timeline.map((r) => `| ${r.id} | ${fmt(r.outStart)} | ${r.narrationStart != null ? fmt(r.narrationStart) : "—"} | ${r.text.replace(/\|/g, "/")} |`).join("\n");
  const delays = Object.entries(VOICE_DELAY_MS).map(([k, v]) => `${k} (${v}ms)`).join(", ") || "none";
  fs.writeFileSync(path.join(QA_DIR, "qa-prompt.md"), `# Video QA — ${DEMO_CONFIG.productName}

Upload \`${path.relative(process.cwd(), FINAL)}\` to a video-capable model (e.g. Gemini) with this prompt:

---

Watch this product demo. For each distinct action that happens on screen, note the timestamp it occurs visually and the timestamp the narration describes it. Flag any gap over 2 seconds. List them as a table with the drift in seconds.

Then, while you have the video open, also check:
1. Is any text too small to read at 720p?
2. Does any scene linger past the point of interest?
3. Is anything on screen that should not ship — a real client or person's name, an email address, an internal tooltip, debug UI, a browser error?
4. Does any narration line describe something that is not on screen at that moment?

Deliberate voice delays (do not flag these): ${delays}.

Expected timeline:

| Scene | Picture starts | Voice starts | Narration |
| --- | --- | --- | --- |
${table}

---

Progressive drift (each scene further behind than the last) means a clip's audio was not padded to its video length.
`);

  console.log(`stills + contact sheet → ${path.relative(process.cwd(), QA_DIR)}/`);
  console.log(`model prompt          → ${path.relative(process.cwd(), path.join(QA_DIR, "qa-prompt.md"))}`);
  const report = readJson<{ misses: unknown[] }>(path.join(OUT, "scene-report.json"), { misses: [] });
  if (report.misses.length) problems.push(`${report.misses.length} scene step(s) did not run during recording (scene-report.json)`);
  const fallback = Object.values(readJson<Record<string, VoiceEntry>>(MANIFEST, {})).filter((v) => v.engine !== "edge-tts");
  if (fallback.length) problems.push(`${fallback.length} narration line(s) use a fallback voice`);
  if (problems.length) {
    console.warn("\nQA flags:\n" + problems.map((p) => `  • ${p}`).join("\n"));
  } else {
    console.log("\nSync check passed: every clip's audio matches its video; no drift.");
  }
}

// -------------------------------------------------------------------- main
/** One short video per section of the product, cut from the same recording and voice files. */
function snippets() {
  const self = path.relative(process.cwd(), __filename);
  for (const [name, ids] of Object.entries(SNIPPETS)) {
    const missing = ids.filter((id) => !(id in NARRATION));
    if (missing.length) throw new Error(`snippet "${name}" names unknown scene(s): ${missing.join(", ")}`);
    console.log(`\n— snippet ${name}: ${ids.join(", ")}`);
    const r = spawnSync("npx", ["tsx", self, "assemble", `--scenes=${ids.join(",")}`, `--out=snippets/${name}.mp4`], { stdio: "inherit" });
    if (r.status !== 0) throw new Error(`snippet "${name}" failed`);
  }
}

const commands: Record<string, () => void> = {
  check,
  voice,
  assemble,
  qa,
  all: () => { voice(); assemble(); qa(); },
  snippets,
};
if (!commands[cmd]) {
  console.log("usage: demo-record.ts <check|voice|assemble|qa|all|snippets> [--force] [--scenes=id,id] [--out=name.mp4]");
  process.exit(cmd === "help" ? 0 : 1);
}
try {
  commands[cmd]();
} catch (err) {
  console.error(`\n✗ ${(err as Error).message}`);
  process.exit(1);
}
