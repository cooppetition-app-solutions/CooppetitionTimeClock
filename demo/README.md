# TimeClock — demo and promotional videos

Narrated, subtitled videos of TimeClock, made from code with the `demo-video-builder` skill (the
same engine and structure as the Trakkables Travel and Flow videos). Voice: Ava
(`en-US-AvaMultilingualNeural`, `+4%`).

| Video | Shows | Length | Command | Output |
| --- | --- | --- | --- | --- |
| **Office** (default) | owners, admins and payroll, on a laptop | 3:00 | `npm run …` | `demo-output/office/timeclock-office-demo.mp4` |
| **Crew** | employees, foremen and the site kiosk, on a phone and a tablet | 2:50 | `DEMO_VIDEO=crew npm run …` | `demo-output/crew/timeclock-crew-demo.mp4` |
| **Promo** | the whole product in one fast pass | 1:10 | `DEMO_VIDEO=promo npm run …` | `demo-output/promo/timeclock-promo.mp4` |
| **Teaser** | clock in → on site → payroll, for social posts | 0:42 | `DEMO_VIDEO=teaser npm run …` | `demo-output/teaser/timeclock-teaser.mp4` |

The office and crew videos also cut into short **section videos** (`npm run snippets` →
`demo-output/<video>/snippets/`), each opening and closing with its own slide. Finished copies are
committed in `../videos/`.

## Where it records: a local copy of the app, on demo data

The videos record the real TimeClock app from this repo, run locally with `DATA_BACKEND=memory`
(the made-up companies Northline Builders and Ridgeview Contracting). No database, no real accounts,
nothing is sent anywhere, and every run starts from the same data.

The app runs at a set time of day (`faketime`, from `local-app/clocks.json`) so the story lines up:

- **Office:** Friday 11 Dec 2026, 9:52 a.m. in Toronto. The Northline crews have been on site
  since 7:00 and the pay period is two weeks in.
- **Crew:** the same Friday at 6:50 a.m. in Toronto, just before the 7:00 shifts.
- **Promo, teaser:** the same Friday at 8:52 a.m. in Toronto, which is 6:52 a.m. in Vancouver
  (current time-zone data keeps British Columbia on daylight time all year), so Ridgeview's crew
  clocks in on camera. These two record with a Vancouver browser.

```bash
bash local-app/timeclock-local.sh start crew     # builds the app the first time; restarts it fresh
bash local-app/timeclock-local.sh stop
```

Restart before each recording: scenes clock people in and approve timesheets, and the data lives
in memory. The browser's clock is matched to the app's, and the browser stands at each job site
(`standAt`) so the GPS geofence check sees the worker on site.

The app is shown on a **stage** (`stage/index.html`): a charcoal-and-steel job-site backdrop with a
blueprint grid, a tower crane and a hazard stripe; the app inside a phone, tablet or laptop frame
(a real iframe, so every tap is a real click); a caption beside it for each scene; a fingertip (or
a mouse arrow on the laptop) and ripple for every tap; amber rings on what the narration points
at; and a shift-progress bar along the bottom where a hard hat moves from CLOCK IN to CLOCK OUT.
Full-screen title slides open and close each video: a time card drops in and is stamped
"IN 7:00" on the way in, and a steel beam swings in on the way out.

## One-time setup

```bash
cd demo
npm install
pip install -U edge-tts numpy     # plus ffmpeg and faketime (apt install ffmpeg faketime)
npm run check
```

## Make the videos

```bash
bash local-app/timeclock-local.sh start office
npm run voice && npm run record && npm run build && npm run snippets

bash local-app/timeclock-local.sh start crew
DEMO_VIDEO=crew npm run voice
DEMO_VIDEO=crew npm run record
DEMO_VIDEO=crew npm run build
DEMO_VIDEO=crew npm run snippets

bash local-app/timeclock-local.sh start promo
DEMO_VIDEO=promo npm run voice && DEMO_VIDEO=promo npm run record && DEMO_VIDEO=promo npm run build

bash local-app/timeclock-local.sh start teaser
DEMO_VIDEO=teaser npm run voice && DEMO_VIDEO=teaser npm run record && DEMO_VIDEO=teaser npm run build
```

After a big change to the narration, record twice: the second pass uses the pacing the first one
learned (`demo-output/<video>/pace.json`).

## Sound: music and job-site effects

Applied at `assemble` time (no re-record needed), in `scripts/demo-record.ts`:

- **Music:** an original score composed in code for every edit by `assets/music/compose.py`
  (royalty-free, owned outright; numpy only; the same composer as the Travel videos). Each scene
  has a mood in its video's `MOODS`: **calm** while a screen is being read, **lift** when moving
  along, **excite** for the opening, the close and big moments. It is ducked under the narration.
  Set `music: null` in `demo.config.ts` to turn it off, or point `music.file` at a licensed track.
- **Job-site effects:** synthesised by `assets/sfx/make_sfx.py` (also royalty-free) and placed per
  scene in each video's `SFX`: a distant **diesel rumble** and the **time-card punch** under the
  opening slide, a soft **whoosh** as the slide lifts, a **chime** for confirmations, a **keypad
  beep** at the kiosk, and an **end-of-shift horn** under the closing slide. `sfxVolume` in
  `demo.config.ts` sets their overall level.

## The scenes

**Office video** (`e2e/demo/office/`, laptop, signed in as Dana, the owner):

| # | Scene id | Shows | Section video |
| --- | --- | --- | --- |
| 1 | `of-00-intro` | Opening slide | full video only |
| 2 | `of-01-dashboard` | On site now: headcount, by job, everyone's status | On site now |
| 3 | `of-02-schedule` | Schedule grid → add a Saturday shift for Ben, notify him | Scheduling |
| 4 | `of-03-jobs` | Jobs → Etobicoke: geofence radius, flag or block, QR, kiosk, offline rules | Jobs and sites |
| 5 | `of-04-people` | People: roles, location consent, add a person | People |
| 6 | `of-05-timesheets` | Timesheets → Ravi's missed break → approve for payroll | Timesheets |
| 7 | `of-06-payroll` | Payroll export: last period, providers, Download CSV, rows | Payroll export |
| 8 | `of-07-messages` | Message the King St crew about freezing rain, read receipts | Messages |
| 9 | `of-08-brand` | Company & branding, overtime rule sets | Branding and rules |
| 10 | `of-09-integrations` | Payroll and messaging connections, ready to hook up | Branding and rules |
| 11 | `of-10-close` | Closing slide | full video only |

**Crew video** (`e2e/demo/crew/`, phone and tablet):

| # | Scene id | Shows | Section video |
| --- | --- | --- | --- |
| 1 | `cr-00-intro` | Opening slide | full video only |
| 2 | `cr-01-clock-in` | Tyler at King St: job, task, location consent, Clock in | Clocking in |
| 3 | `cr-02-schedule` | Schedule: two weeks ahead, directions | Schedule, hours and messages |
| 4 | `cr-03-hours` | Hours: day by day, totals → Submit timesheet | Schedule, hours and messages |
| 5 | `cr-04-messages` | Messages from the office, mark as read | Schedule, hours and messages |
| 6 | `cr-05-qr` | Ravi at Etobicoke: needs a QR scan → scans the site code → clocks in | QR check-in and no-signal mode |
| 7 | `cr-06-offline` | No signal: start a break, saved on the phone, synced when back online | QR check-in and no-signal mode |
| 8 | `cr-07-crew` | Marco (foreman): crew today, punch Aisha in ("phone died") | Foreman tools |
| 9 | `cr-08-approve` | Crew timesheets → approve Tyler (foreman) | Foreman tools |
| 10 | `cr-09-sites` | Site settings: no-signal mode, location tracking, QR, kiosk | Foreman tools |
| 11 | `cr-10-kiosk` | Tablet kiosk at Etobicoke: Jordan's PIN → Clock in | The site kiosk |
| 12 | `cr-11-close` | Closing slide | full video only |

**Promo** (`e2e/demo/promo/`): opening slide → Mei clocks in on her phone in Vancouver → Oscar at
the Ridgeview kiosk → the office dashboard → approve a timesheet → payroll export → Ridgeview's
own branding (white-label) → closing slide. **Teaser** (`e2e/demo/teaser/`) reuses three of those
scenes with shorter lines.

Narration (`*/narration.ts`) is a draft written from the app itself and `docs/ARCHITECTURE.md`.
It only claims what the app does today: payroll and messaging integrations are described as built
to connect, not as live. Rewrite it in your own voice before publishing (`npm run build` and
`npm run snippets` again; ~2 min, no re-record).

To try scenes without recording: `DEMO_VIDEO=crew npx tsx scripts/try-scenes.ts cr-01-clock-in
cr-02-schedule` runs them against the local copy and saves a screenshot after each one to
`demo-output/<video>/try/`.

## Changing things later

| Change | Edit | Rerun |
| --- | --- | --- |
| The app changed | selectors in `*/scenes.ts` | `record`, `build`, `snippets` |
| Narration | `*/narration.ts` | `build`, `snippets` |
| Music moods / sound effects | `MOODS` / `SFX` in `*/index.ts` | `assemble`, `snippets` |
| Captions, slides, stage look | `*/scenes.ts`, `e2e/demo/slides.ts`, `stage/index.html` | `record`, `build` |
| Time of day for a video | `local-app/clocks.json` | `record`, `build` |

## QA

`npm run qa` checks every clip's audio against its video (no drift), saves a still at each
narration start (`qa/contact-sheet.jpg`) and writes `qa/qa-prompt.md` for a video-capable model.

## Notes for this environment

- Playwright needs its own ffmpeg to record. If `npx playwright install ffmpeg` isn't an option,
  point `PLAYWRIGHT_BROWSERS_PATH` at a folder holding `ffmpeg-<rev>/ffmpeg-linux` as a link to the
  system ffmpeg (an older Playwright ffmpeg build silently wrote no video), and set
  `DEMO_CHROMIUM_PATH` to a Chromium binary.
- Behind an HTTPS proxy with its own certificate authority, edge-tts needs to trust that CA.
