// Voice-over for the crew video: one line per scene id. A draft written from the app itself and
// docs/ARCHITECTURE.md — rewrite it in your own voice before publishing (`npm run build` and
// `npm run snippets` again; ~2 min, no re-recording). Each line stands alone, because section
// videos reuse scenes.
export const NARRATION: Record<string, string> = {
  "cr-00-intro":
    "This is TimeClock for crews and foremen. Clock in from the job site on any phone, or at the site's tablet, even where there's no signal. Here's how a morning on site works.",
  "cr-01-clock-in":
    "It's ten to seven at the King Street condo. Tyler opens TimeClock and his job for today is already there, with his task. One tap, and he's on the clock. GPS confirms he's on site, and today's shift is right below.",
  "cr-02-schedule":
    "Schedule shows the next two weeks: the job, the address, the hours, and any notes from the office, with directions one tap away.",
  "cr-03-hours":
    "Hours shows every day of the pay period, with regular time, overtime and breaks worked out by the rules for your province. When it looks right, submit the timesheet for approval.",
  "cr-04-messages":
    "Messages from the office land right here: a schedule change, a weather update, or a reminder about safety gear.",
  "cr-05-qr":
    "Some sites ask for a QR scan at the gate as well as GPS. Ravi scans the code posted at the Etobicoke warehouse, and his punch is marked as checked on the spot.",
  "cr-06-offline":
    "No signal in the basement? On sites that allow it, punches are saved on the phone with the real time and place, then sent automatically as soon as the signal comes back.",
  "cr-07-crew":
    "Foremen see their whole crew at a glance: who's on the clock, who's on break, and who hasn't shown up yet. If a phone dies at the gate, the foreman can punch that worker in, and the punch is marked as entered by them.",
  "cr-08-approve":
    "Foremen approve their crew's timesheets from the site. Tyler's hours are all there, day by day, and the office gives final approval before payroll.",
  "cr-09-sites":
    "Each site gets its own rules. The foreman chooses whether punches can be saved without signal, and when location is recorded. The site's QR code is here too, along with the switch that turns a tablet into the site kiosk.",
  "cr-10-kiosk":
    "No phone? No problem. The kiosk is a shared tablet locked to the site. Jordan taps in his PIN, sees his name, and clocks in.",
  "cr-11-close":
    "TimeClock: on the clock in seconds, on any phone or the site tablet, even with no signal. Book a demo at cooppetition.com.",
};

/** Extra delay before a scene's voice starts (ms). Default 800 ms (demo.config.ts) leaves room for a sound. */
export const VOICE_DELAY_MS: Record<string, number> = {
  "cr-00-intro": 2600, // the time card drops and is stamped first
  "cr-11-close": 1400,
};
